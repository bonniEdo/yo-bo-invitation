(() => {
  const reader = document.getElementById('story-dialog');
  const trigger = document.getElementById('story-read');
  const body = reader.querySelector('.story-reader-body');
  trigger.addEventListener('click', () => {
    const top = window.scrollY;
    reader.addEventListener('close', () => {
      trigger.focus({preventScroll:true});
      window.scrollTo({top, behavior:'instant'});
    }, {once:true});
    reader.showModal();
    body.scrollTop = 0;
    body.focus({preventScroll:true});
  });
  body.tabIndex = 0;
  reader.querySelectorAll('button').forEach(button => {
    button.addEventListener('click', () => reader.close());
  });
})();
