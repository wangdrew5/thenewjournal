// The tape on the desk appears again on the song page.
export default function CassetteArt({ label }: { label: string }) {
  return (
    <svg className="cassette-art" viewBox="0 0 200 128" aria-hidden="true" focusable="false">
      <rect x="1" y="1" width="198" height="126" rx="8" fill="#211f24" stroke="#625654" />
      <rect x="6" y="6" width="188" height="116" rx="4" stroke="#494046" fill="none"/>
      <rect x="14" y="12" width="172" height="78" rx="4" fill="#efe3c8" />
      <path d="M14 16Q14 12 18 12H182Q186 12 186 16V22H14" fill="#c4553a"/>
      <path d="M14 24H186M26 44H174" stroke="#b8a888" />
      <text x="28" y="40" fontFamily="'Cormorant Garamond', Georgia, serif" fontStyle="italic" fontSize="15" fill="#3b2a1c">{label}</text>
      <rect x="46" y="49" width="108" height="34" rx="17" fill="#141117"/>
      <rect x="83" y="59" width="34" height="14" rx="2" fill="#a69278"/>
      <path d="M86 59Q89 66 86 73M112 59Q110 66 112 73" stroke="#503037" strokeWidth="4" />
      {[65,135].map(x => (
        <g key={x} transform={`translate(${x} 66)`}>
          <circle r="12" fill="#eee0bf" />
          <circle r="9" fill="#17151a"/>
          <g className="tape-reel" stroke="#eee0bf" strokeWidth="3">
            {[0,60,120,180,240,300].map(angle => <path key={angle} d="M0 5V10" transform={`rotate(${angle})`}/>)}
          </g>
        </g>
      ))}
      <text x="24" y="72" fontWeight="bold" fontSize="16" fill="#35282d">A</text>
      <path d="M44 126l10-26h92l10 26" fill="#343036" stroke="#554d50"/>
      <circle cx="74" cy="114" r="4" fill="#1a1815" />
      <circle cx="126" cy="114" r="4" fill="#1a1815" />
      {[11,189].map(x => <g key={x} stroke="#a79e88"><circle cx={x} cy="115" r="3"/><path d={`M${x-2} 113l4 4`}/></g>)}
    </svg>
  );
}
