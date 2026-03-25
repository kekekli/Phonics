// pages/index/index.js
Page({
  data: {
    units: [
      { id: 'Unit 1', name: '你好，新朋友', icon: '👋', progress: 0, locked: false },
      { id: 'Unit 2', name: '我的身体', icon: '💪', progress: 0, locked: false },
      { id: 'Unit 3', name: '快乐校园', icon: '🏫', progress: 0, locked: false },
      { id: 'Unit 4', name: '美味食物', icon: '🍎', progress: 0, locked: false },
      { id: 'Unit 5', name: '我的玩具', icon: '🧸', progress: 0, locked: false },
      { id: 'Unit 6', name: '数字大作战', icon: '🔢', progress: 0, locked: false }
    ]
  },

  onShow() {
    this.refreshProgress();
  },

  refreshProgress() {
    try {
      const completedUnits = wx.getStorageSync('completed_units') || [];
      const units = this.data.units.map((unit) => {
        const isCompleted = completedUnits.includes(unit.id);
        // 强制解锁：无论之前是否完成，这里始终保持 locked 为 false
        return {
          ...unit,
          progress: isCompleted ? 100 : 0,
          locked: false
        };
      });
      this.setData({ units });
    } catch (e) {
      console.error('Refresh Progress Error:', e);
    }
  },

  onTapUnit(e) {
    const { id, name } = e.currentTarget.dataset;
    const unit = this.data.units.find(u => u.id === id);
    if (unit && unit.locked) {
      wx.showToast({ title: '完成前面的单元来解锁', icon: 'none' });
      return;
    }
    wx.navigateTo({
      url: `/pages/learn/learn?unitId=${id}&unitName=${name}`
    });
  }
});
