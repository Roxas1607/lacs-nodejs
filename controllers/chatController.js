exports.show = (req, res) => {
  res.render('pages/chat', {
    title: 'Chat en ligne',
    nodeUrl: '', // same origin — socket.io on this server
  });
};
