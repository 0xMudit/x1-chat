'use client'
import {useId} from 'react'

export type ArtTone='amber'|'violet'|'mint'|'blue'

export function QuickArt({tone}:{tone:ArtTone}){
  const id=useId().replace(/[^a-zA-Z0-9_-]/g,'')
  const fill=(name:string)=>'url(#'+id+'-'+name+')'
  return <svg viewBox="0 0 128 100" className="quick-art" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id={id+'-glass'} x1="0" y1="0" x2="1" y2="1">
        <stop stopColor="#fff9d1" stopOpacity=".94"/><stop offset=".28" stopColor="#ffc45e" stopOpacity=".7"/>
        <stop offset=".65" stopColor="#f47723" stopOpacity=".42"/><stop offset="1" stopColor="#9f3d17"/>
      </linearGradient>
      <linearGradient id={id+'-metal'} x1="0" y1="0" x2="1" y2=".4">
        <stop stopColor="#864622"/><stop offset=".38" stopColor="#ffe4a0"/><stop offset=".7" stopColor="#d18440"/><stop offset="1" stopColor="#673015"/>
      </linearGradient>
      <linearGradient id={id+'-paper'} x1="0" y1="0" x2=".85" y2="1">
        <stop stopColor="#fff0ff"/><stop offset=".5" stopColor="#dba9e9"/><stop offset="1" stopColor="#86609c"/>
      </linearGradient>
      <linearGradient id={id+'-mint'} x1="0" y1="0" x2="0" y2="1">
        <stop stopColor="#e3fff7"/><stop offset=".23" stopColor="#8ae7d5"/><stop offset=".65" stopColor="#30aa9d"/><stop offset="1" stopColor="#14746e"/>
      </linearGradient>
      <linearGradient id={id+'-blue'} x1="0" y1="0" x2="1" y2="1">
        <stop stopColor="#bfe1ff"/><stop offset=".36" stopColor="#75a9ed"/><stop offset="1" stopColor="#3969b2"/>
      </linearGradient>
    </defs>
    {tone==='amber'&&<g transform="rotate(13 64 50)">
      <path d="M64 7C45 7 33 20 33 37c0 12 6 19 15 28 4 4 5 8 5 12h22c0-5 1-8 5-12 9-9 15-16 15-28C95 20 83 7 64 7Z" fill={fill('glass')} stroke="#ffd184" strokeWidth="1.8"/>
      <path d="M42 36c0-11 7-21 18-24M79 15c7 4 11 10 13 18" fill="none" stroke="#fff1c1" strokeWidth="2.6" strokeLinecap="round" opacity=".9"/>
      <path d="M57 72 51 40l8 7 5-10 5 10 8-7-6 32" fill="none" stroke="#ffe37d" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M54 73h20l-1 12-5 5h-8l-5-5Z" fill={fill('metal')} stroke="#edb564"/>
      <path d="m55 77 18-3m-18 8 18-4m-16 8 15-4" stroke="#704021" strokeWidth="1.6"/>
      <path d="M60 90h8" stroke="#e9a25c" strokeWidth="2" strokeLinecap="round"/>
    </g>}
    {tone==='violet'&&<g strokeLinejoin="round">
      <path d="m15 52 100-36-41 65-18-24-22 9 5-15Z" fill={fill('paper')} stroke="#edc9f5" strokeWidth="1.5"/>
      <path d="m39 51 76-35-59 41-22 9Z" fill="#b381c1" stroke="#e4b8ed" strokeWidth="1.2"/>
      <path d="m56 57 59-41-41 65Z" fill="#aa72bb" stroke="#e5b3ef" strokeWidth="1.3"/>
      <path d="m15 52 100-36-76 35Z" fill="#e8c5f1"/>
      <path d="m56 57 59-41-41 65" fill="none" stroke="#f7d6ff" strokeWidth="1.5"/>
    </g>}
    {tone==='mint'&&<g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d="M43 30 21 50l22 19M84 30l22 20-22 19M72 20 56 80" stroke="#103f3b" strokeWidth="13"/>
      <path d="M43 30 21 50l22 19M84 30l22 20-22 19M72 20 56 80" stroke={fill('mint')} strokeWidth="10"/>
      <path d="M42 27 20 47m65-20 21 19M71 17 55 77" stroke="#d5fff5" strokeWidth="2" opacity=".85"/>
    </g>}
    {tone==='blue'&&<g>
      <rect x="26" y="25" width="69" height="58" rx="7" transform="rotate(-17 60 54)" fill="#3d69a5" stroke="#8bb8ef" strokeWidth="1.6"/>
      <rect x="32" y="20" width="69" height="58" rx="7" transform="rotate(-9 66 49)" fill="#5285cb" stroke="#91bcf2" strokeWidth="1.6"/>
      <g transform="rotate(9 70 44)">
        <rect x="36" y="14" width="69" height="58" rx="8" fill={fill('blue')} stroke="#b5d5ff" strokeWidth="1.7"/>
        <path d="M62 34c1-7 14-9 17-1 4 9-9 10-9 17" fill="none" stroke="#28548d" strokeWidth="5" strokeLinecap="round"/>
        <circle cx="70" cy="58" r="3" fill="#28548d"/>
        <path d="M43 24c1-3 4-5 8-5h44" stroke="#e3f2ff" strokeWidth="1.6" fill="none" opacity=".8"/>
      </g>
    </g>}
  </svg>
}
