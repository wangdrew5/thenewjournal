import { memo, useId } from "react";
import "./horizons.css";

// Wide scenery is allowed to stretch with the horizon. The printed vignettes
// have their own square view boxes, anchored in the space beside each leaf.
const palettes = [
  ["#0a203b", "#396787", "#ffb780", "#995975", "#412f55", "#151d38"],
  ["#040e28", "#192f69", "#92618d", "#604b82", "#202554", "#070e29"],
  ["#10283b", "#467990", "#ffc084", "#c06b54", "#723e47", "#231d37"],
  ["#04172a", "#0a4051", "#5ca7a0", "#217473", "#11424a", "#041c2a"],
  ["#130f2f", "#433976", "#e49396", "#89568c", "#463866", "#141630"],
];

function Terrain({ scene, id }: {scene: number; id: string}) {
  const [, , , far, near, ink] = palettes[scene];
  const sea = scene === 0 || scene === 1;
  const windows = scene === 1;
  const sand = scene === 2;
  const paper = scene === 4;
  const wave = (i: number) => {
    const x = i * 289 % 1660 - 30, y = (i * i * 7 + i * 29) % 291;
    return <path key={i} d={`M${x} ${718+y}h${6+(i*13)%60}`} opacity={.1+(i%5)*.06} />;
  };
  return (
    <svg className="horizon" viewBox="0 0 1600 1000" preserveAspectRatio="none">
      <defs>
        <linearGradient id={id+"sea"} x2="0" y2="1">
          <stop stopColor={near}/><stop offset=".55" stopColor={ink}/><stop offset="1" stopColor="#050e22"/>
        </linearGradient>
        <pattern id={id+"windows"} width="32" height="49" patternUnits="userSpaceOnUse">
          <path d="M4 4h4m13 0h4M12 18h4m6 0h4M3 32h4" stroke="#ffc797" strokeWidth="5" opacity=".48"/>
        </pattern>
        <pattern id={id+"sand"} width="160" height="38" patternUnits="userSpaceOnUse">
          <path d="M0 9Q40 22 80 9T160 9M0 14Q40 27 80 14T160 14" stroke="#ffd4a2" strokeWidth="1" opacity=".27" fill="none"/>
        </pattern>
      </defs>
      <g className="dl horizon-distance" fill="#fff0cc" opacity=".36">
        {Array.from({length:12},(_,i)=><path key={i} transform={`translate(${i*853%1840-180} ${264+(i*149)%310}) scale(${.45+i%5*.22})`}
          d="M-70 9Q-20 6 18 -2Q50 -22 74 -19Q126 -68 220 -7L346 9Z" opacity={.25+i%4*.16}/>)}
      </g>
      <path fill={far} d="M0 516L70 546L117 541L231 624L388 548L628 612L940 529L1294 605L1408 559L1460 563L1570 480L1600 477V1000H0Z"/>
      <path fill={near} opacity=".78" d="M0 605L87 581L170 644L267 616L305 620L343 591L910 730L1242 626L1303 650L1436 593L1486 619L1600 568V1000H0Z"/>
      {windows && Array.from({length:68},(_,i)=>{
        const x = i*25, h = 26 + i*i*13%104;
        return <g key={i} transform={`translate(${x} ${726-h})`}>
          <rect width="27" height={h} fill={ink}/>
          {i%4===1 && <path d="M4 0v-9h4v-16h2v16h10v9" fill={ink}/>}
          <rect className={i%8===0 ? "window-glow" : ""} width="22" height={h} fill={"url(#"+id+"windows)"}/>
        </g>;
      })}
      {sea ? <>
        <path d="M0 718H1600V1000H0Z" fill={"url(#"+id+"sea)"}/>
        <g stroke={windows?"#7e9ae4":"#ffd9ac"} strokeWidth="1.4" className="ripple-band">{Array.from({length:220},(_,i)=>wave(i))}</g>
        <g stroke="#ffd38f" strokeLinecap="round" opacity={windows ? .48 : .85}>
          {[0,1,2].map(n=><g className="reflection" key={n} style={{animationDelay:-n*1.6+"s"}}>
            {Array.from({length:25},(_,j)=>{
              const y = j*3+n, w = 3 + j*j*7%(y+15);
              return <path key={j} d={`M${(windows?1382:254)-w/2+Math.sin(y*2)*y*.67} ${720+y*3.1}h${w}`} strokeWidth={1+y/29} opacity={1-y/88}/>;
            })}
          </g>)}
        </g>
      </> : <>
        {sand && <g fill={near}>
          <path d="M0 405L64 412L73 456L114 470L142 614L178 673H0ZM1542 555L1554 397L1600 390V667H1462L1492 575Z"/>
          <path d="M14 431L65 420L74 458L111 475L141 610L99 568L83 505L72 552L51 473ZM1542 555L1554 397L1572 415L1561 503L1549 581Z" fill="#d28560"/>
        </g>}
        {[0,1,2,3].map(n=><g key={n} transform={`translate(0 ${631+n*84})`}>
          <path d={n%2 ? "M0 40Q86 -41 181 12T440 53H1176Q1304 -77 1462 4T1660 -16V440H0Z" :
            "M0 2Q116 82 285 5T470 24H1140Q1260 -27 1365 36T1610 -16V440H0Z"}
            stroke={paper?"#f7b295":"#fbc49b"} strokeOpacity={paper?.61:.22}
            fill={[far,near,ink,"#071625"][n]}/>
        </g>)}
        {sand && <path fill={"url(#"+id+"sand)"} d="M0 639Q220 750 390 635L1210 662Q1410 760 1600 620V1000H0Z"/>}
      </>}
    </svg>
  );
}

function Whale({id}: {id:string}) {
  return <g className="gliding-whale">
    <defs>
      <linearGradient id={id+"skin"} x2=".1" y2="1">
        <stop stopColor="#5879ae"/><stop offset=".42" stopColor="#183569"/><stop offset="1" stopColor="#071e44"/>
      </linearGradient>
      <linearGradient id={id+"belly"} x2=".7" y2=".5">
        <stop stopColor="#efd9b9"/><stop offset="1" stopColor="#7491aa"/>
      </linearGradient>
    </defs>
    <g transform="translate(305 -125) scale(-.53 .53)">
 <g transform="translate(10 -18) rotate(-10 285 368)" strokeLinejoin="round">
  <path d="M146 331Q259 300 315 334Q356 321 367 335L351 342Q416 386 474 360C501 345 470 313 492 272Q503 306 515 311Q536 272 580 272Q559 285 543 335Q534 351 515 358Q461 423 310 435C215 457 112 440 49 374Q32 352 146 331Z" fill={"url(#"+id+"skin)"} stroke="#d8b690" strokeWidth="2.4"/>
  <path d="M49 375Q100 401 162 385Q208 375 245 402Q263 421 333 432Q158 474 49 375" fill={"url(#"+id+"belly)"}/>
  <path d="M65 384Q135 422 192 398T312 435M73 393Q144 435 200 411T291 439M97 408Q155 441 209 427T265 442M121 423Q187 446 230 436" stroke="#244365" fill="none" strokeWidth="2"/>
  <path d="M204 391C271 367 303 429 351 467Q394 502 424 506C358 536 243 469 204 391Z" fill={"url(#"+id+"skin)"} stroke="#9bb2bc" strokeWidth="2"/>
  <path d="M215 398Q258 421 297 468Q343 500 402 508M66 369Q93 383 144 375Q180 366 197 388" fill="none" stroke="#8daac6" strokeWidth="2"/>
  <circle cx="172" cy="378" r="6" fill="#061126" stroke="#eabb76" strokeWidth="2"/>
  <circle cx="171" cy="377" r="1.7" fill="#fff4c1"/>
  <path d="M97 351Q120 338 207 334T359 367M232 353Q305 347 362 377T472 374" fill="none" stroke="#e8dbbb" opacity=".57" strokeWidth="3" strokeLinecap="round" strokeDasharray="1 12 2 6 1 20 2 8"/>
 </g></g>
  </g>;
}

function Crane() {
  return <g stroke="#ffeccc" strokeWidth=".9" strokeLinejoin="round">
    <path fill="#d6a690" d="M-101 -38L-50 -25L-26 3L46 17L123 -25L43 35L-29 36L-51 -15L-66 -29Z"/>
    <g className="crane-wing">
      <path fill="#fde4bf" d="M-26 3L27 -87L33 20Z"/>
      <path fill="#e8aa89" d="M27 -87L14 16L33 20Z"/>
    </g>
    <path d="M-29 36L3 10L42 34L15 71Z" fill="#bb8093"/>
    <path d="M-26 3L2 12L56 36L-39 63Z" fill="#fff1c9"/>
    <path d="M2 12L-39 63L56 36Z" fill="#f7c29f"/>
    <path d="M-101 -38L-66 -29L-87 -27Z" fill="#f3b18c"/>
  </g>;
}

function Dial() {
  return <g transform="rotate(14 148 150)">
    <circle cx="148" cy="150" r="99" fill="#482934" stroke="#efba78" strokeWidth="4"/>
    <circle cx="148" cy="150" r="91" fill="#ffe1a6" stroke="#b06a43" strokeWidth="4"/>
    <circle cx="148" cy="150" r="63" fill="none" stroke="#9b634b"/>
    {Array.from({length:60},(_,i)=><path key={i} d={i%5?"M148 67v5":"M148 67v14"} transform={`rotate(${i*6} 148 150)`} stroke="#66363d" strokeWidth={i%5?1:4}/>)}
    <path d="M148 150L107 126M148 150L164 86" stroke="#582432" fill="none" strokeWidth="6"/>
    <path className="clock-hand" d="M148 171V77" stroke="#d34a2d" strokeWidth="2"/>
    <circle cx="148" cy="150" r="6" fill="#77333b"/>
  </g>;
}

function Island() {
  return <g>
    <path d="M25 170L112 149L156 156L237 151L278 173L179 220L153 285L119 223Z" fill="#071e30"/>
    <path d="M25 170L119 181L153 285L119 223ZM278 173L188 190L153 285L179 220Z" fill="#15414b"/>
    <path d="M28 170L130 158L267 173L116 182Z" fill="#62a497"/>
    <g fill="#062636">
      {[54,80,128,156,222,243].map((x,i)=><path key={x} transform={`translate(${x} 169) scale(${.49+i%3*.28})`} d="M0 -105L-13 -61L-8 -63L-18 -35L-11 -39L-24 -10L-3 -13V4H3V-13L21 -10L12 -39L18 -35L8 -63L12 -61Z"/>)}
      <path d="M144 171V125L174 96L209 128V172Z"/>
    </g>
    <path d="M136 128L174 95L202 122H225L189 94H174M189 102V78H197V110" fill="#102234"/>
    <path d="M179 103L210 126V170L179 164" fill="#2c4651"/>
    <path d="M151 139h7v13h-7zm9 0h7v13h-7zm28 -5h9v26h-9Z" fill="#ffce7b" className="window-glow"/>
  </g>;
}

function Margin({scene, right, id}: {scene:number; right:boolean; id:string}) {
  const moon = right === (scene===1 || scene===2 || scene===3);
  return <div className={right ? "margin-art east" : "margin-art west"}>
    <svg viewBox="0 0 300 300" className="margin-drawing">
      <defs>
        <radialGradient id={id+"aura"}><stop stopColor="#ffe6a5" stopOpacity=".7"/><stop offset="1" stopColor="#ffad73" stopOpacity="0"/></radialGradient>
      </defs>
      <g fill="none" stroke="#ffe1ac" strokeWidth=".68" opacity=".59">
        <circle cx="150" cy="150" r="112"/><circle cx="150" cy="150" r="117" strokeDasharray="1 6"/>
        <path d="M-55 230Q110 250 385 -76M35 -105Q75 130 358 270"/>
      </g>
      {moon && <>
        <circle cx="150" cy="150" r="190" fill={"url(#"+id+"aura)"} className="shimmer"/>
        <circle cx="150" cy="150" r="84" fill="#ffe6ae"/>
        <path d="M74 185Q128 136 155 158Q203 128 229 164A81 81 0 0 1 74 185" fill="#f5bd8b" opacity=".42"/>
        <path d="M-84 174L-37 167Q15 123 50 158Q68 147 99 171L144 176Z" fill="#f8c991" className="margin-cloud"/>
      </>}
      {scene===0 && !right && <g className="margin-flock" fill="#193351">
        {[0,1,2].map(i=><path key={i} transform={`translate(${26+i*85} ${105-i%2*42}) scale(${.6+i*.15})`} d="M0 0Q24 -9 46 11Q75 -16 113 -9Q78 -8 46 24Q22 2 0 0"/>)}
      </g>}
      {scene===0 && right && Array.from({length:10},(_,i)=><g key={i} transform={`translate(${30+i*21} ${319-i*25})`}>
        <g className="weightless" style={{animationDelay:-i*.8+"s"}}>
          <path d="M-39 0H32L52 -9H-16Z" fill="#fff1c0"/><path d="M-39 0H32V15H-39" fill="#b96348"/>
          <path d="M32 0L52 -9V5L32 15Z" fill="#713847"/>
        </g>
      </g>)}
      {scene===1 && !right && <Whale id={id}/>}
      {scene===2 && !right && <g className="weightless"><Dial/></g>}
      {scene===3 && right && <g className="weightless"><Island/></g>}
      {scene===3 && !right && <g transform="translate(30 138) scale(.8)" className="isle-lights">
        {[[100,0,1.4],[15,108,.8],[212,56,.66],[160,-127,.5],[12,-79,.64],[273,213,1.12]].map(([x,y,s],i)=>
          <g key={i} transform={`translate(${x} ${y}) scale(${s})`}>
            <g className="lantern-float" style={{animationDelay:-i*3.2+"s"}}>
              <circle r="86" fill={"url(#"+id+"aura)"}/>
              <path d="M-16 -23Q0 -29 16 -23L12 14Q0 20 -12 14Z" fill="#f58d48" stroke="#ffdc9e"/>
              <path d="M-11 -20L-8 14H8L11 -20Z" fill="#ffbf64"/>
              <ellipse cy="14" rx="12" ry="4" fill="#fff2b7"/>
            </g>
          </g>)}
      </g>}
      {scene===4 && [[148,153,1.02],[73,282,.42],[237,59,.32]].map(([x,y,s],i)=>
        <g key={i} transform={`translate(${x} ${y}) scale(${right?s:-s} ${s}) rotate(${i*18-10})`}>
          <g className="weightless" style={{animationDelay:-i*2+"s"}}><Crane/></g>
        </g>)}
      {[[-3,52],[86,244],[273,80],[202,23],[311,249]].map(([x,y],i)=><g key={i} transform={`translate(${x} ${y})`}>
        <path className="twinkle" style={{animationDelay:-i*.7+"s"}} d="M0 -10Q0 0 6 0Q0 0 0 10Q0 0 -6 0Q0 0 0 -10" fill="#fff0bf"/>
      </g>)}
    </svg>
  </div>;
}

// Keep the same silhouettes through a turn without rebuilding hundreds of
// pieces of scenery for every render of the reader.
export default memo(function Horizons({scene}: {scene:number}) {
  const id = useId().replace(/:/g,"");
  const [a,b,c] = palettes[scene];
  return <div className={"sky-view view-"+scene} style={{background:`linear-gradient(${a}, ${b} 32%, ${c} 62%)`}}>
    <div className="star-paper"/>
    <Margin scene={scene} right={false} id={id+"w"}/>
    <Margin scene={scene} right id={id+"e"}/>
    <Terrain scene={scene} id={id}/>
    <div className="sky-shade"/>
  </div>;
});
