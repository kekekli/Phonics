// pages/index/index.js
Page({
  data: {
    starCount: 0,
    units: [
      { id: 'Unit 1', name: '你好，新朋友', icon: '👋', progress: 0, locked: false },
      { id: 'Unit 2', name: '我的身体', icon: '💪', progress: 0, locked: false },
      { id: 'Unit 3', name: '快乐校园', icon: '🏫', progress: 0, locked: false },
      { id: 'Unit 4', name: '美味食物', icon: '🍎', progress: 0, locked: false },
      { id: 'Unit 5', name: '我的玩具', icon: '🧸', progress: 0, locked: false },
      { id: 'Unit 6', name: '数字大作战', icon: '🔢', progress: 0, locked: false }
    ]
  },

  onShow: function() {
    this.refreshProgress();
  },

  refreshProgress: function() {
    try {
      var completedUnits = wx.getStorageSync('completed_units') || [];
      var units = this.data.units.map(function(unit, index, arr) {
        var isCompleted = completedUnits.indexOf(unit.id) !== -1;
        var newUnit = Object.assign({}, unit);
        newUnit.progress = isCompleted ? 100 : 0;
        
        // 保持强行解锁（按要求：为了方便测试体验，所有关卡保持默认开启）
        newUnit.locked = false;
        return newUnit;
      });
      // 重新计算星星总数：每个完成的单元给 20 颗星
      var starCount = completedUnits.length * 20;
      this.setData({ units: units, starCount: starCount });
    } catch (e) {
      console.error('Refresh Progress Error:', e);
    }
  },

  onTapUnit: function(e) {
    var dataset = e.currentTarget.dataset;
    var id = dataset.id;
    var name = dataset.name;
    var unit = this.data.units.find(function(u) { return u.id === id; });
    
    if (unit && unit.locked) {
      wx.showToast({ title: '完成前面的单元来解锁', icon: 'none' });
      return;
    }
    wx.navigateTo({
      url: '/pages/learn/learn?unitId=' + id + '&unitName=' + name
    });
  }
});
