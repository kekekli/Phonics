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

  onLoad(options) {
    const { unitId, unitName } = options;
    const unitWords = wordsData.filter(w => w.rule_hall === unitId);
    
    this.audioCtx = wx.createInnerAudioContext();
    
    // 监听播放错误
    this.audioCtx.onError((res) => {
      console.warn('Audio Play Error:', res);
      if (res.errCode === 10001 || res.errMsg.includes('fail')) {
        wx.showToast({ title: '音频文件待添加', icon: 'none', duration: 1000 });
      }
    });
    
    const currentWord = unitWords[0] || null;
    const layoutSize = this.calculateLayoutSize(currentWord);

    this.setData({
      unitId,
      unitName,
      allWords: unitWords,
      currentIndex: 0,
      currentWord,
      layoutSize,
      progress: (1 / unitWords.length) * 100
    });
  },

  calculateLayoutSize(word) {
    if (!word) return 'normal';
    const len = word.ui_blocks.length;
    if (len <= 5) return 'normal';
    if (len <= 7) return 'medium';
    return 'compact';
  },

  onUnload() {
    if (this.audioCtx) {
      this.audioCtx.destroy();
    }
  },

  playSound(file, type = 'ipa') {
    if (!file) return;
    this.audioCtx.stop();
    const path = type === 'ipa' ? `/assets/audio/ipa/${file}` : `/assets/audio/words/${file}`;
    this.audioCtx.src = path;
    this.audioCtx.play();
  },

  onTapPhoneme(e) {
    const { indices, sound } = e.currentTarget.dataset;
    console.log('Tapped Phoneme, Indices:', indices);
    this.setData({ activeIndices: indices });
    this.playSound(sound, 'ipa');
    
    setTimeout(() => {
      this.setData({ activeIndices: [] });
    }, 600);
  },

  onPlayFullWord() {
    if (this.data.currentWord) {
      this.playSound(this.data.currentWord.full_word_audio, 'word');
      // 全词播放时高亮所有积木
      const allIdx = this.data.currentWord.ui_blocks.map((_, i) => i);
      this.setData({ activeIndices: allIdx });
      setTimeout(() => this.setData({ activeIndices: [] }), 800);
    }
  },

  onAutoBlend() {
    const phonemes = this.data.currentWord.phonemes;
    phonemes.forEach((p, i) => {
      setTimeout(() => {
        this.setData({ activeIndices: p.block_indices });
        this.playSound(p.sound_url, 'ipa');
      }, i * 800);
    });

    setTimeout(() => {
      this.onPlayFullWord();
    }, phonemes.length * 800);
  },

  onNext() {
    const nextIdx = this.data.currentIndex + 1;
    if (nextIdx < this.data.allWords.length) {
      this.updateWord(nextIdx);
    } else {
      const completedUnits = wx.getStorageSync('completed_units') || [];
      if (!completedUnits.includes(this.data.unitId)) {
        completedUnits.push(this.data.unitId);
        wx.setStorageSync('completed_units', completedUnits);
      }
      wx.showModal({
        title: '太棒了！',
        content: '你已完成本单元的所有单词！',
        showCancel: false,
        success: () => this.onBack()
      });
    }
  },

  onPrev() {
    if (this.data.currentIndex > 0) {
      this.updateWord(this.data.currentIndex - 1);
    }
  },

  updateWord(index) {
    const nextWord = this.data.allWords[index];
    this.setData({
      currentIndex: index,
      currentWord: nextWord,
      layoutSize: this.calculateLayoutSize(nextWord),
      progress: ((index + 1) / this.data.allWords.length) * 100,
      activeIndices: []
    });
  },

  onBack() {
    wx.navigateBack();
  }
});
