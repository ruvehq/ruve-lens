// Offline Ruve primitives and inline artwork. Source and adaptation notes in docs/brand.md.
export const mark = `<svg aria-hidden="true" width="40" height="40" viewBox="0 0 100 100">
  <g transform="scale(0.25) translate(-212 -48)">
    <defs>
      <clipPath id="ring">
        <path clip-rule="evenodd" d="M293 129C340 113 401 90 453 77C482 69 507 67 529 73C572 84 597 120 597 165V321C597 369 563 405 513 415C472 422 418 427 380 425C338 423 304 404 279 371C250 332 230 278 228 233C226 182 250 145 293 129Z M512 248A100 100 0 1 0 312 248A100 100 0 1 0 512 248Z"/>
      </clipPath>
      <linearGradient id="inside" x1="20%" y1="0%" x2="64%" y2="90%">
        <stop stop-color="#EC7B50"/>
        <stop offset=".4" stop-color="#C4542D"/>
        <stop offset="1" stop-color="#C4542D"/>
      </linearGradient>
      <linearGradient id="outside" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop stop-color="#F7C2AA"/>
        <stop offset=".35" stop-color="#EC7B50"/>
        <stop offset="1" stop-color="#EC7B50"/>
      </linearGradient>
    </defs>
    <g clip-path="url(#ring)">
      <path d="M293 129C340 113 401 90 453 77C482 69 507 67 529 73C572 84 597 120 597 165V321C597 369 563 405 513 415C472 422 418 427 380 425C338 423 304 404 279 371C250 332 230 278 228 233C226 182 250 145 293 129Z M512 248A100 100 0 1 0 312 248A100 100 0 1 0 512 248Z" fill="url(#inside)" fill-rule="evenodd"/>
      <path d="M212 162C268 119 391 102 471 143C534 163 583 241 599 326L625 52H210Z" fill="url(#outside)"/>
      <path d="M218 216C234 294 281 341 352 357C402 394 472 419 523 414L565 448H210Z" fill="url(#outside)"/>
    </g>
  </g>
</svg>`
