const view = new URLSearchParams(location.search).get('view');
if (view === 'tablet') await import('./tablet');
else if (view === 'both') {
  document.body.insertAdjacentHTML('beforeend', `<div class="proto"><b>New interface · prototype</b><i></i><em>hero left, familiar right: they are connected</em><button data-one>Hero only</button></div>
  <div class="both"><iframe src="?view=hero&bare&go=lobby" title="Hero"></iframe><iframe src="?view=tablet&bare" title="Familiar"></iframe></div>`);
  document.querySelector<HTMLButtonElement>('[data-one]')!.onclick = () => location.assign('?view=hero');
} else await import('./hero');
export {};
