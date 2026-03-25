// pages/learn/learn.js
const wordsData = require('../../data/words.js');

Page({
  data: {
    unitId: '',
    unitName: '',
    allWords: [],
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
    
    // 初始化唯一的音频实例，微信 InnerAudioContext 自带 FileID 处理能力
    this.audioCtx = wx.createInnerAudioContext();
    
    var currentWord = unitWords[0] || null;
    var layoutSize = this.calculateLayoutSize(currentWord);

    this.setData({
      unitId: unitId,
      unitName: unitName,
      allWords: unitWords,
      currentIndex: 0,
      currentWord: currentWord,
      layoutSize: layoutSize,
      progress: (1 / unitWords.length) * 100
    });
  },

  calculateLayoutSize: function(word) {
    if (!word) return 'normal';
    var len = word.ui_blocks.length;
    if (len <= 5) return 'normal';
    if (len <= 7) return 'medium';
    return 'compact';
  },

  onUnload: function() {
    if (this.audioCtx) {
      this.audioCtx.destroy();
    }
  },

  // 极简播放函数：完全信任微信底层
  playSound: function(fileId) {
    if (!fileId) return;
    
    const that = this;
    this.audioCtx.stop();
    
    // 直接赋值 FileID，不再手动调用 downloadFile。
    // 这能有效规避 encodeURIComponent 在部分平台失效的问题。
    console.log('Playing:', fileId);
    this.audioCtx.src = fileId;
    this.audioCtx.play();

    this.audioCtx.onError((res) => {
      console.error('Audio Play Error:', res);
      // 如果 FileID 含有特殊音标字符报错，微信底层会给出提示
      if (res.errCode === 10001 || res.errCode === 10004) {
        wx.showToast({ title: '音频资源异常', icon: 'none' });
      }
    });
  },

  onTapPhoneme: function(e) {
    var dataset = e.currentTarget.dataset;
    this.setData({ activeIndices: dataset.indices });
    this.playSound(dataset.sound);
    
    var that = this;
    setTimeout(function() {
      that.setData({ activeIndices: [] });
    }, 600);
  },

  onPlayFullWord: function() {
    if (this.data.currentWord) {
      this.playSound(this.data.currentWord.full_word_audio);
      var allIdx = [];
      for (var i = 0; i < this.data.currentWord.ui_blocks.length; i++) {
        allIdx.push(i);
      }
      this.setData({ activeIndices: allIdx });
      var that = this;
      setTimeout(function() {
        that.setData({ activeIndices: [] });
      }, 1000); // 增加整词高亮时长
    }
  },

  onAutoBlend: function() {
    var phonemes = this.data.currentWord.phonemes;
    var that = this;
    // 连读逻辑：平衡流畅度与稳定性
    phonemes.forEach(function(p, i) {
      setTimeout(function() {
        that.setData({ activeIndices: p.block_indices });
        that.playSound(p.sound_url);
      }, i * 1000); 
    });

    setTimeout(function() {
      that.onPlayFullWord();
    }, phonemes.length * 1000 + 200);
  },

  onNext: function() {
    var nextIdx = this.data.currentIndex + 1;
    if (nextIdx < this.data.allWords.length) {
      this.updateWord(nextIdx);
    } else {
      var that = this;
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
    if (this.data.currentIndex > 0) {
      this.updateWord(this.data.currentIndex - 1);
    }
  },

  updateWord: function(index) {
    var nextWord = this.data.allWords[index];
    this.setData({
      currentIndex: index,
      currentWord: nextWord,
      layoutSize: this.calculateLayoutSize(nextWord),
      progress: ((index + 1) / this.data.allWords.length) * 100,
      activeIndices: []
    });
  },

  onBack: function() {
    wx.navigateBack();
  }
});
