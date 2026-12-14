// A branch outside the window casts a soft shadow over the oak. The leaves,
// sash and dust all move independently of the lettering and the reading surface.
export default function WindowLight() {
  return <div className="window-light" aria-hidden="true">
    <div className="sash-light" />
    <svg className="oak-shadow" viewBox="0 0 480 480">
      <defs>
        <path id="oak-leaf" d="M0 0Q-63 -30 -21 -106Q28 -41 0 0Z"/>
        <g id="oak-branch">
          <path d="M0 5Q50 -126 -4 -243Q57 -138 8 3Z"/>
          {[0,1,2,3,4].map(i=><g key={i} transform={`translate(${23-2*(i-2)**2} ${-50-i*43})`}>
            <use href="#oak-leaf" transform={`rotate(${-48+i*8}) scale(${1.15-i*.14})`}/>
            <use href="#oak-leaf" transform={`rotate(${85-i*9}) scale(${1-i*.1})`}/>
          </g>)}
        </g>
      </defs>
      <path d="M500 -30Q428 169 144 307Q411 150 462 -30Z"/>
      <use href="#oak-branch" transform="translate(438 82) rotate(-101) scale(1.35)"/>
      <use href="#oak-branch" transform="translate(368 161) rotate(-151) scale(1.15)"/>
      <use href="#oak-branch" transform="translate(281 224) rotate(-124) scale(.93)"/>
      <use href="#oak-branch" transform="translate(385 121) rotate(-72) scale(1.04)"/>
    </svg>
    <div className="sun-dust">
      {Array.from({length:26},(_,i)=><i key={i} style={{
        left:i*31%80+"%",top:i*79%103+"%",animationDelay:-i*3.71+"s",
        animationDuration:18+i%9*2+"s",width:i%4===1?3:1.6,
      }} />)}
    </div>
  </div>;
}
