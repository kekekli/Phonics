// pages/learn/learn.js
const wordsData = require('../../data/words.js');

Page({
  data: {
    unitId: '',
    unitName: '',
    // allWords is removed from data to prevent rendering bottleneck
    currentIndex: 0,
    currentWord: null,
    activeIndices: [],
    progress: 0,
    layoutSize: 'normal'
  },

  onLoad: function(options) {
    var unitId = options.unitId;
    var unitName = options.unitName;
    var unitWords = wordsData.filter(function(w) {
      return w.rule_hall === unitId;
    });
    
    if (unitWords.length === 0) {
      wx.showToast({ title: '暂无单词数据', icon: 'none' });
      setTimeout(function() { wx.navigateBack(); }, 1500);
      return;
    }

    // 把不会渲染到界面的全量数据挂载在 this 上，极大减少 setData 的序列化耗时
    this.allWords = unitWords;
    this.audioCtx = wx.createInnerAudioContext();
    this.timers = [];      // 幽灵计时器收容所
    this.lastTapTime = 0;  // 防抖时间戳记录

    var currentWord = unitWords[0] || null;
    var layoutSize = this.calculateLayoutSize(currentWord);

    this.setData({
      unitId: unitId,
      unitName: unitName,
      currentIndex: 0,
      currentWord: currentWord,
      layoutSize: layoutSize,
      progress: unitWords.length ? (1 / unitWords.length) * 100 : 0,
      totalWords: unitWords.length
    });
  },

  // 集中清理所有的定时器任务
  clearAllTimers: function() {
    if (this.timers && this.timers.length > 0) {
      this.timers.forEach(function(timerId) {
        clearTimeout(timerId);
      });
      this.timers = [];
    }
    // 只要打断，立刻让积木回归静默状态
    this.setData({ activeIndices: [] });
  },

  calculateLayoutSize: function(word) {
    if (!word) return 'normal';
    var len = word.ui_blocks.length;
    if (len <= 5) return 'normal';
    if (len <= 7) return 'medium';
    return 'compact';
  },

  onUnload: function() {
    // 第一时间清空正在排队的动画和倒计时
    this.clearAllTimers(); 
    if (this.audioCtx) {
      this.audioCtx.stop();
      this.audioCtx.destroy();
    }
  },

  playSound: function(fileId) {
    if (!fileId) return;
    
    const that = this;
    // 保险起见，播新声音之前必须停止老声音
    this.audioCtx.stop();
    
    console.log('Playing:', fileId);
    this.audioCtx.src = fileId;
    this.audioCtx.play();

    this.audioCtx.onError(function(res) {
      console.error('Audio Play Error:', res);
      if (res.errCode === 10001 || res.errCode === 10004) {
        wx.showToast({ title: '音频资源异常', icon: 'none' });
      }
    });
  },

  // 基础防范：通过时间戳阻止连续电击（300ms 间隔）
  checkDebounce: function() {
    const now = Date.now();
    if (now - this.lastTapTime < 300) {
      return false; // 如果点得太快，属于机枪扫射，直接驳回不予通过
    }
    this.lastTapTime = now;
    return true;
  },

  onTapPhoneme: function(e) {
    if (!this.checkDebounce()) return;
    
    // 每次主动点击单音，必须打断所有曾经可能在念整词的倒计时，强行抢夺控制权
    this.clearAllTimers();

    var dataset = e.currentTarget.dataset;
    // 立刻亮起当前积木
    this.setData({ activeIndices: dataset.indices });
    this.playSound(dataset.sound);
    
    var that = this;
    var timer = setTimeout(function() {
      // 0.6 秒后媳灭
      that.setData({ activeIndices: [] });
    }, 600);
    this.timers.push(timer); // 将这个关灯任务收容进数组管理起来
  },

  onPlayFullWord: function() {
    if (!this.checkDebounce()) return;
    this.clearAllTimers();

    if (this.data.currentWord) {
      this.playSound(this.data.currentWord.full_word_audio);
      var allIdx = [];
      for (var i = 0; i < this.data.currentWord.ui_blocks.length; i++) {
        allIdx.push(i);
      }
      this.setData({ activeIndices: allIdx });
      
      var that = this;
      var timer = setTimeout(function() {
        that.setData({ activeIndices: [] });
      }, 1000); // 增加整词高亮时长
      this.timers.push(timer);
    }
  },

  onAutoBlend: function() {
    if (!this.checkDebounce()) return;
    // 启动新的连读前，必须抹杀上一回合可能的残影倒计时
    this.clearAllTimers();

    var phonemes = this.data.currentWord.phonemes;
    var that = this;
    
    phonemes.forEach(function(p, i) {
      var timer = setTimeout(function() {
        that.setData({ activeIndices: p.block_indices });
        that.playSound(p.sound_url);
      }, i * 1000); 
      that.timers.push(timer);
    });

    var endTimer = setTimeout(function() {
      that.onPlayFullWord();
    }, phonemes.length * 1000 + 200);
    this.timers.push(endTimer);
  },

  onNext: function() {
    if (!this.checkDebounce()) return;
    // 切词前必须第一时间清理所有“在路上”的声音请求和闪烁请求！
    this.clearAllTimers(); 
    this.audioCtx.stop();

    var nextIdx = this.data.currentIndex + 1;
    if (nextIdx < this.allWords.length) {
      this.updateWord(nextIdx);
    } else {
      var that = this;
      var completedUnits = wx.getStorageSync('completed_units') || [];
      if (completedUnits.indexOf(this.data.unitId) === -1) {
        completedUnits.push(this.data.unitId);
        wx.setStorageSync('completed_units', completedUnits);
      }
      
      wx.showModal({
        title: '太棒了！',
        content: '你已完成本单元的所有单词！',
        showCancel: false,
        success: function() {
          that.onBack();
        }
      });
    }
  },

  onPrev: function() {
    if (!this.checkDebounce()) return;
    this.clearAllTimers();
    this.audioCtx.stop();

    if (this.data.currentIndex > 0) {
      this.updateWord(this.data.currentIndex - 1);
    }
  },

  updateWord: function(index) {
    var nextWord = this.allWords[index];
    this.setData({
      currentIndex: index,
      currentWord: nextWord,
      layoutSize: this.calculateLayoutSize(nextWord),
      progress: ((index + 1) / this.allWords.length) * 100
      // 这里的 activeIndices 我们在 clearAllTimers 的时候已经清空过了，不会残留
    });
  },

  onBack: function() {
    wx.navigateBack();
  }
});
