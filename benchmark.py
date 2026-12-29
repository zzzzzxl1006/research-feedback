import json,re,math,collections
from pathlib import Path
import sys
if len(sys.argv)!=2:
 raise SystemExit("Usage: python benchmark.py qasper-train-v0.3.json")
db=json.loads(Path(sys.argv[1]).read_text(encoding="utf8"))
ids=['1910.03042','1811.00942','1909.08402','1909.00694','1705.09665']
def words(text):return [s for s in re.findall(r'[a-z]+|\d+(?:\.\d+)?%?',text.lower()) if s not in 'the and for is of to in a'.split()]
items=[]
for id in ids:
 d=db[id];pars=[('Abstract',d['abstract'])]+[(s['section_name'],p) for s in d['full_text'] for p in s['paragraphs'] if p.strip()]
 pars+=[('Figure / Table',x['caption']) for x in d['figures_and_tables'] if x['caption']]
 bag=[collections.Counter(words(p)) for _,p in pars];N=len(bag);avg=sum(sum(c.values()) for c in bag)/N
 freq=collections.Counter(w for c in bag for w in c)
 for q in d['qas']:
  terms=set(words(q['question']))
  def score(i):
   c=bag[i];length=sum(c.values())
   return sum(math.log(1+(N-freq[w]+.5)/(freq[w]+.5))*c[w]*2.2/(c[w]+1.2*(.25+.75*length/avg)) for w in sorted(terms) if c[w])
  gold=set(p.removeprefix("FLOAT SELECTED: ").strip() for x in q['answers'] for p in x['answer']['evidence'])
  expected=[i for i,(_,p) in enumerate(pars) if p.strip() in gold]
  def rank(s):
   return [i for i in sorted(range(N),key=s,reverse=True) if s(i)>0][:3]
  old=rank(lambda i:len(terms.intersection(bag[i])))
  new=rank(score)
  answer=q['answers'][0]['answer']
  text=answer['free_form_answer'] or ' · '.join(answer['extractive_spans']) or {True:'Yes',False:'No'}[answer['yes_no']]
  aw=set(words(text))
  joint=rank(lambda i:4*len(terms.intersection(bag[i]))+len(aw.intersection(bag[i])))
  items.append(dict(id=id,key=q['question_id'],gold=expected,old=old,bm=new,new=joint,n=N,section=[pars[i][0] for i in expected]))
  if not expected: raise ValueError(q["question_id"])
valid=[x for x in items if x['gold']]
for k in ['old','bm','new']:print(len(valid),sum(bool(set(x[k])&set(x['gold'])) for x in valid))
Path('results.json').write_text(json.dumps(items),encoding='utf8')
