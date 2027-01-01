/** Whether this page is the studio's Public map panel, which frames it (studio-public-view.tsx). */
export const isInStudio = (): boolean =>
  new URLSearchParams(window.location.search).get('studio-public') === '1';
