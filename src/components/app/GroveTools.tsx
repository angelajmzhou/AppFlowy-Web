import { CalendarDays, CalendarRange, Network, Settings2, SquareCheckBig, Search, Timer, ListChecks, Plus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

const tools = [
  ['plan', 'Daily plan', CalendarRange],
  ['calendar', 'Calendar', CalendarDays],
  ['tasks', 'Assignment Tracker', SquareCheckBig],
  ['study', 'Study timer', Timer],
  ['review', 'Weekly review', ListChecks],
  ['graph', 'Graph', Network],
  ['search', 'Search pages & tasks', Search],
  ['settings', 'Connections', Settings2],
] as const;

type Study = { now: number; timer: { phase: string; endsAt?: number } };

// Time left on a running study timer, so it stays in sight from any page.
function StudyCountdown() {
  const [end, setEnd] = useState<{ at: number; phase: string } | null>(null);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    // The server's clock is the reference, so a device with a skewed clock still counts correctly.
    const apply = ({ now, timer }: Study) =>
      setEnd(timer.endsAt ? { at: Date.now() + timer.endsAt - now, phase: timer.phase } : null);
    const load = () =>
      fetch('/api/pomodoro')
        .then(response => (response.ok ? response.json() : null))
        .then(data => data?.timer && apply(data))
        .catch(() => undefined);
    const onChange = (event: Event) => apply((event as CustomEvent<Study>).detail);

    void load();
    const poll = setInterval(load, 15000);
    const tick = setInterval(() => setNow(Date.now()), 1000);

    window.addEventListener('grove-study', onChange);
    return () => {
      clearInterval(poll);
      clearInterval(tick);
      window.removeEventListener('grove-study', onChange);
    };
  }, []);

  if (!end) return null;
  const seconds = Math.max(0, Math.ceil((end.at - now) / 1000));

  return (
    <time className="grove-countdown" data-phase={end.phase}>
      {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
    </time>
  );
}

export function GroveNavigation() {
  const { hash } = useLocation();
  const navigate = useNavigate();

  return <nav aria-label="Workspace tools" className="grove-navigation">
    <button onClick={()=>window.dispatchEvent(new Event('grove-capture'))} aria-keyshortcuts="Alt+N">
      <Plus size={16}/>Quick add<kbd>Alt N</kbd>
    </button>
    {tools.map(([key,label,Icon])=><button key={key}
      aria-current={hash === '#grove/'+key ? 'page' : undefined}
      onClick={()=>navigate({hash:'grove/'+key})}>
      <Icon size={16}/>{label}
      {key === 'study' && <StudyCountdown/>}
    </button>)}
  </nav>;
}

export function GroveTool({route}:{route:string}) {
  const container=useRef<HTMLDivElement>(null);

  useEffect(()=>{
    const host=container.current;

    if (!host) return;
    const shadow=host.shadowRoot || host.attachShadow({mode:'open'});
    const sheet=document.createElement('link');

    sheet.rel='stylesheet';
    sheet.href='/app.css';
    const target=document.createElement('div');

    shadow.replaceChildren(sheet,target);
    const script=document.createElement('script');

    script.src='/app.js';
    script.onload=()=>window.dispatchEvent(new CustomEvent('grove-mount',{detail:target}));
    script.onerror=()=>{target.textContent='Could not load Grove. Reload to retry.'};

    if ('mountGroveTool' in window) window.dispatchEvent(new CustomEvent('grove-mount',{detail:target}));
    else document.head.append(script);
    return ()=>{
      script.remove();
      window.dispatchEvent(new CustomEvent('grove-unmount',{detail:target}));
    };
  },[]);

  return <div ref={container} className="grove-tool" data-tool={route}/>;
}
