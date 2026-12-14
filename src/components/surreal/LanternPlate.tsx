import { useId } from "react";

// A vertical illustration for the book. The center crop doubles as the phone's
// horizontal plate, so the lit house stays visible at both aspect ratios.
export default function LanternPlate() {
  const id = useId();
  const paint = (key: string) => "url(#" + id + key + ")";
  return (
    <svg className="lantern-plate" viewBox="0 0 600 820" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id={id+"sky"} x2=".18" y2="1">
          <stop stopColor="#061926"/><stop offset=".39" stopColor="#124558"/>
          <stop offset=".62" stopColor="#69a6a0"/><stop offset=".95" stopColor="#ffc080"/>
        </linearGradient>
        <radialGradient id={id+"glow"}>
          <stop stopColor="#ffe198" stopOpacity=".82"/><stop offset=".32" stopColor="#ffa348" stopOpacity=".28"/>
          <stop offset="1" stopColor="#fe9857" stopOpacity="0"/>
        </radialGradient>
        <linearGradient id={id+"fire"} x2=".1" y2="1">
          <stop stopColor="#ef6c2d"/><stop offset=".6" stopColor="#ffc265"/><stop offset="1" stopColor="#fffac0"/>
        </linearGradient>
        <g id={id+"lamp"}>
          <circle r="82" fill={paint("glow")} />
          <path d="M-17 -18 Q0 -26 17 -18 L14 19Q0 24 -14 19Z" stroke="#f6c178" strokeWidth="1.4" fill={paint("fire")}/>
          <path d="M-7 -20L-5 18M7 -20L5 18M-16 -13Q0 -19 16 -13M-14 13Q0 17 14 13" fill="none" stroke="#be5836" opacity=".5"/>
          <ellipse cy="19" rx="14" ry="3" fill="#ffd16a"/><ellipse cy="18" rx="7" ry="3" fill="#fffee3"/>
        </g>
        <path id={id+"pine"} d="M0 0L-8 27L-4 25L-14 47L-9 44L-19 66L-14 64L-24 90L-4 85L-3 102H3L4 85L22 91L13 61L18 65L9 41L14 46L4 22L8 26Z"/>
        <path id={id+"spark"} d="M0 -10Q0 0 7 0Q0 0 0 10Q0 0 -7 0Q0 0 0 -10" fill="#ffdd97"/>
      </defs>
      <path fill={paint("sky")} d="M0 0H600V820H0Z"/>
      {Array.from({length:95},(_,i)=><circle key={i} cx={i*157%599} cy={i*i*13%498} r={i%4*.36+.6} opacity={(i%7+3)*.09} fill="#ffedc0" />)}
      <g stroke="#f8da96" opacity=".62" fill="none">
        <circle cx="310" cy="374" r="177"/><circle cx="310" cy="374" r="186" strokeDasharray="2 7"/>
        <circle cx="310" cy="374" r="244"/>
        <path d="M-26 353Q320 408 641 84M75 570Q360 440 564 93"/>
      </g>
      <circle cx="310" cy="374" r="253" fill={paint("glow")}/>
      <circle cx="310" cy="374" r="148" fill="#ffe7b2"/>
      <path d="M0 334Q57 310 99 339Q119 332 143 348L250 359L0 369ZM642 232Q590 245 570 239Q520 238 507 267Q475 262 456 274L354 284L600 273" fill="#ffd29a" opacity=".7"/>
      <path d="M0 461L85 406L173 474L212 460L330 537L438 463L475 470L575 368L600 374V820H0" fill="#37727a"/>
      <path d="M0 471L111 520L160 509L310 594L463 504L512 522L600 471V820H0" fill="#1d5460"/>
      {/* A floating island and a single window. */}
      <path d="M139 464L197 505L223 503L275 567L315 627L354 561L373 552L395 513L431 498L478 464Z" fill="#0e3643"/>
      <path d="M139 464L272 479L315 627L275 567L223 503Z" fill="#072632"/>
      <path d="M295 468L358 473L315 627Z" fill="#153e47"/>
      <path d="M143 464Q234 428 295 444T477 464Q309 487 143 464" fill="#071f2c"/>
      <g fill="#0a3642">
        {[[190,395,.66],[227,345,1.03],[254,389,.7],[405,352,1.07],[437,412,.52]].map(([x,y,s])=>
          <use key={x} href={"#"+id+"pine"} transform={`translate(${x} ${y}) scale(${s})`} />)}
      </g>
      <path d="M265 459V398L302 364L350 374L382 411V458Z" fill="#163f48"/>
      <path d="M264 459V398L301 362L337 401V459Z" fill="#854838"/>
      <path d="M254 404L301 352L353 359L393 408H337L301 367L264 407Z" fill="#0b2836"/>
      <path d="M348 366V335H362V381Z" fill="#0b2836"/>
      <path d="M356 326 C389 294 313 316 374 265" fill="none" stroke="#c2875f" strokeWidth="4" strokeLinecap="round" opacity=".6"/>
      <circle cx="303" cy="424" r="77" fill={paint("glow")}/>
      <path d="M289 407H314V444H289ZM351 419H369V438H351Z" fill="#ffdb73"/>
      <path d="M302 407V445M288 425H314M360 419V438" stroke="#723928" strokeWidth="3"/>
      <g fill="#092a35">{Array.from({length:15},(_,i)=><use key={i} href={"#"+id+"pine"} transform={`translate(${i*47-14} ${526+(i*37%49)+95*Math.sin(i*.22)}) scale(1.5)`} />)}</g>
      <path fill="#082735" d="M0 609Q250 765 600 609V820H0Z"/>
      {[[75,270,.84],[178,190,.52],[335,118,.42],[462,163,.96],[502,332,.54],[104,452,.38],[164,558,.62],[492,577,.85],[531,456,1.4],[46,590,1.7],[250,294,.33],[332,542,.34]].map(([x,y,s],i)=>
        <g key={x} transform={`translate(${x} ${y}) scale(${s}) rotate(${i%2 ? 9 : -7})`}>
          <use className="paper-light" href={"#"+id+"lamp"} style={{animationDelay: -i*1.34+"s"}}/>
        </g>)}
      {[[409,95],[300,130],[132,216],[490,209],[143,384],[407,293],[263,525]].map(([x,y])=>
        <use key={x} href={"#"+id+"spark"} x={x} y={y}/>)}
    </svg>
  );
}
