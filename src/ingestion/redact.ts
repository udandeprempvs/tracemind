const sensitive = /password|passwd|secret|api[_-]?key|openai_key|authorization|cookie|credential|private[_-]?key|(?:^|[_-])token$|Token$/;
const assignment = String.raw`([\w.-]*(?:password|passwd|secret|token|api[_-]?key|openai_key|private[_-]?key|authorization|cookie|credential)[\w.-]*\s*["']?\s*[:=]\s*)`;
export function redact(value:unknown, secrets:string[]=[]):unknown {
  if (typeof value==='string') {
    let s=value;
    for (const secret of secrets.filter(s=>s.length>=4).sort((a,b)=>b.length-a.length)) s=s.split(secret).join('[REDACTED]');
    return s.replace(/-----BEGIN ([A-Z0-9 ]*PRIVATE KEY)-----[\s\S]*?-----END \1-----/g,'[REDACTED]')
      .replace(/\b(?:sk-[A-Za-z0-9_-]{8,}|gh[pousr]_[A-Za-z0-9_]{8,}|github_pat_[A-Za-z0-9_]{8,}|AKIA[A-Z0-9]{16})\b/g,'[REDACTED]')
      .replace(/\b(Bearer\s+)[A-Za-z0-9._~+\/-]+=*/gi,'$1[REDACTED]')
      .replace(new RegExp(assignment+String.raw`(?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')`,'gi'),'$1"[REDACTED]"')
      .replace(new RegExp(assignment+String.raw`[^\s,"';&}]+`,'gi'),'$1[REDACTED]')
      .replace(/(https?:\/\/)[^\s/@:]+:[^\s/@]+@/g,'$1[REDACTED]@');
  }
  if (Array.isArray(value)) return value.map(v=>redact(v,secrets));
  if (value && typeof value==='object') return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,sensitive.test(k)||sensitive.test(k.toLowerCase())?'[REDACTED]':redact(v,secrets)]));
  return value;
}

// Redact structured source documents as objects, not merely as text patterns.
// JSONL keeps its line count so verified source line references remain usable.
export function redactDocument(text:string,secrets:string[]=[]):string {
  // Mask complete multiline blocks before JSONL splitting, retaining line offsets.
  const masked=text.replace(/-----BEGIN ([A-Z0-9 ]*PRIVATE KEY)-----[\s\S]*?-----END \1-----/g,block=>block.split('\n').map(()=>'[REDACTED]').join('\n'));
  const lines=masked.split('\n');
  return lines.map(line=>{
    try{return JSON.stringify(redact(JSON.parse(line),secrets));}
    catch{return redact(line,secrets) as string;}
  }).join('\n');
}
