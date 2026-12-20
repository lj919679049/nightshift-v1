const paths={
 car:'M3 11l2-6h14l2 6m-18 0h18l1 2v5H2v-5l1-2Zm0 7v2h2v-2m14 0v2h2v-2M5 14.5h3m8 0h3',
 tool:'M14 5a6 6 0 0 0-2 6L3 19a2 2 0 0 0 3 3l8-9a6 6 0 0 0 7-8l-4 4-3-3 4-4a6 6 0 0 0-4 3Z',
 map:'M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3Zm7-3v17m6-14v17',
 layers:'m12 2 10 5-10 5L2 7l10-5Zm-10 10 10 5 10-5M2 17l10 5 10-5',
 sound:'M11 4 5 9H2v6h3l6 5V4Zm4 4q4 4 0 8m3-11q7 7 0 14',
 mute:'M11 4 5 9H2v6h3l6 5V4Zm5 5 6 6m0-6-6 6',
 expand:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
 help:'M2 18 4 7q1-4 5-2h6q4-2 5 2l2 11q0 4-5 0l-2-2H9l-3 2q-4 4-4 0Zm4-8h4M8 8v4m7-1h.1m2.4-2h.1',
 arrow:'m5 5 6 7-6 7m8-14 6 7-6 7',next:'m9 5 7 7-7 7',back:'m15 5-7 7 7 7',
 pin:'M12 22s8-8 8-13a8 8 0 1 0-16 0c0 5 8 13 8 13Zm3-13a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 spin:'M7 7C-2 10 0 17 11 17h4M12 14l4 3-4 3m5-4c8-2 6-10-4-10h-3m3 3-4-3 4-3',
 check:'m4 12 5 5L20 6',close:'M5 5l14 14M19 5 5 19',
 camera:'M2 7h5l2-3h6l2 3h5v13H2ZM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z',
 reset:'M4 10a8 8 0 1 1 0 6M3 5v6h6',pause:'M7 4h2v16H7zM15 4h2v16h-2z',
 flag:'M4 22V3q4-2 8 0t8 0v11q-4 2-8 0t-8 0',
 rain:'M6 15a5 5 0 0 1-1-10A7 7 0 0 1 18 7a4 4 0 0 1 0 8M10 13l-2 5m7-5-3 7m6-2-1 3',
 moon:'M21 14A10 10 0 0 1 10 3a9.5 9.5 0 1 0 11 11Z',
 save:'M4 3h13l4 4v14H3V3h1Zm3 18v-8h10v8M8 3v5h8V3',
 down:'M12 3v13m-5-5 5 5 5-5M4 16v5h16v-5',
 up:'M12 16V3m-5 5 5-5 5 5M4 16v5h16v-5',
 arch:'M3 20V6l2-2h14l2 2v14M7 8h10',boost:'m5 18 7-6 7 6M5 11l7-6 7 6',
 cones:'M5 19 10 3h4l5 16M2 20h20M8 10h8m-9 4h10',erase:'m4 17 10-14 8 6-9 12H9l-5-4Zm4-6 8 6m-5 4h11',
 speed:'M3 18a10 10 0 1 1 18 0M12 14l6-6M5 14h1m6-9v1M7 8l1 1',
 timer:'M21 14a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM9 2h6m-3 4v7l3 2M4 5l2 2',
 grip:'M8 4v16m8-16v16M4 5l4 3m-4 4 4 3m8-7 4-3m-4 10 4-3M5 2h14q2 0 2 3v14q0 3-2 3H5q-2 0-2-3V5q0-3 2-3Z',
}
export const icon=(name,size=20)=>'<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+paths[name]+'"/></svg>'
export const btn=(action,label,cls='',title='')=>'<button class="'+cls+'" data-do="'+action+'" '+(title?'title="'+title+'" aria-label="'+title+'"':'')+'>'+label+'</button>'
export const iconBtn=(action,i,label)=>btn(action,icon(i),'icon-btn',label)
export const tabs=[['garage','选车','car'],['tune','组装','tool'],['scene','场景','map'],['blue','蓝图','layers']]
