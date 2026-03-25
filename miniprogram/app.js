// app.js
App({
  onLaunch: function() {
    if (!wx.cloud) {
      console.error('请使用 2.2.3 或以上的基础库以使用云能力');
    } else {
      wx.cloud.init({
        env: 'cloud1-9ge9jv6u7d5e2fde',
        traceUser: true,
      });
    }
    console.log('Phonics Hero Launched with CloudBase');
  }
});
