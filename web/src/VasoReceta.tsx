import { useId } from 'react'

export function VasoReceta({ hex }: { hex: string }) {
 const id = useId()
 return <svg viewBox="0 0 64 100" aria-hidden="true">
 <defs><linearGradient id={id + 'liq'}><stop stopColor="#461e06" stopOpacity=".48"/><stop offset=".16" stopColor="#fff" stopOpacity=".19"/><stop offset=".3" stopColor="#fff197" stopOpacity=".04"/><stop offset=".68" stopColor="#ffbc26" stopOpacity=".13"/><stop offset=".94" stopColor="#290900" stopOpacity=".42"/><stop offset="1" stopColor="#fff" stopOpacity=".35"/></linearGradient>
 <linearGradient id={id + 'foam'} x2="0" y2="1"><stop stopColor="#fff"/><stop offset=".7" stopColor="#fff9ec"/><stop offset="1" stopColor="#f1d7a5"/></linearGradient></defs>
 <ellipse cx="32" cy="94" rx="24" ry="3" fill="#0a2d55" opacity=".09"/>
 <path d="M6 16H58L52 88Q51 95 32 95T12 88Z" fill="#f2f7fc" stroke="#a3b4c4" strokeWidth="1.35"/>
 <path id={id + 'p'} d="M8 18H56L50 85Q49 90 32 90T14 85Z" fill={hex}/><use href={`#${id}p`} fill={`url(#${id}liq)`}/>
 <path fill={`url(#${id}foam)`} stroke="#c2b59e" strokeWidth="1.1" d="M7 27C0 27 1 13 8 13Q11 4 20 8Q32 -1 40 7Q50 4 54 13C66 15 59 28 55 26Q51 30 46 27Q35 32 24 27C18 28 21 35 16 35S14 25 7 27"/>
 <path d="M11 24L16 80L20 84L15 24M51 28L47 80L49 81L53 26" fill="#fff" opacity=".46"/>
 <g fill="#fff7c9" opacity=".66"><circle cx="24" cy="47" r="1.1"/><circle cx="41" cy="35" r="1.2"/><circle cx="32" cy="74" r="1.3"/><circle cx="35" cy="68" r=".8"/><circle cx="23" cy="54" r=".7"/><circle cx="40" cy="57" r="1"/></g></svg>
}
