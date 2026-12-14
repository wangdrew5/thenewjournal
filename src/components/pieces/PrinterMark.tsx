export default function PrinterMark({ letter = false }: {letter?: boolean}) {
  return (
    <svg className="printer-mark" width="90" height="29" viewBox="0 0 90 29" fill="none" stroke="currentColor" aria-hidden="true">
      <path d="M2 15H28M62 15H88M10 12L14 15L10 18M80 12L76 15L80 18"/>
      {letter ? <path d="M34 8H56V22H34ZM34 8L45 17L56 8M34 22L42 15M56 22L48 15"/> :
        <><circle cx="45" cy="15" r="12" strokeDasharray="1 3"/><path fill="currentColor" d="M45 5Q45 15 53 15Q45 15 45 25Q45 15 37 15Q45 15 45 5Z"/></>}
    </svg>
  );
}
