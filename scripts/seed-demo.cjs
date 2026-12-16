// Fills the LOCAL dev database (.env.local) with demo words, likes, views and
// chat messages. Refuses to run against the live project.
//   node scripts/seed-demo.cjs        -> seed 48 words
//   node scripts/seed-demo.cjs clean  -> remove everything it added
const fs = require('fs'), pg = require('pg');
const env = Object.fromEntries(fs.readFileSync('.env.local', 'utf8').split(/\r?\n/).filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]));
const LIVE_REF = 'your-live-project-ref';
if ((env.SUPABASE_DB_URL || '').includes(LIVE_REF) || (env.NEXT_PUBLIC_SUPABASE_URL || '').includes(LIVE_REF)) {
  console.error('Refusing: .env.local points at the LIVE database.'); process.exit(1);
}
let seed = 42; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const words = 'hello pizza love why maybe hope dance coffee sunday mom nope bananas glow kindness wow stay brave tacos moon home peace now enough again listen free try music friends rain laugh begin breathe soon smile wonder alive dream yours chaos vibes taco sleep tea pls yes hug freedom'.split(' ');
const names = 'Ava K.|Leo|Mia R.|Noah|sam.codes|Zoe|Eli M.|Ivy|Kai|Nora P.|Theo|Lila|Omar|June|Felix|Ruby|Hugo|Iris|Max V.|Luna|Owen|Sofia|Jack|Ada|Remy|Cleo|Finn|Maya|Leon|Ella|Milo|Nina|Ezra|Lucy|Jude|Vera|Arlo|Ines|Otis|Nell|Kris|Roma|Tess|Yuki|Dan|Bea|Gus|Pia'.split('|');
const links = [null, 'https://www.instagram.com/x', 'https://t.me/x', 'https://www.threads.net/@x', null, 'https://x.com/x', null];
const chat = ['love this word', 'who wrote this 😄', 'mine is next', 'this site is so simple and so good', 'hi from Toronto 👋', 'how long will it last?', 'the crown is cute', 'someone write pizza', 'respect', 'I saw this on Threads'];
(async () => {
  const c = new pg.Client({ connectionString: env.SUPABASE_DB_URL, ssl: { rejectUnauthorized: false } }); await c.connect();
  await c.query('begin');
  for (const t of ['comments', 'word_likes', 'word_views', 'presence', 'applications', 'issues']) await c.query(`delete from ${t}`);
  if (process.argv[2] !== 'clean') {
    const N = 48; const durs = []; for (let i = 0; i < N; i++) { const r = rnd(); durs.push(Math.round(r < 0.3 ? 10 + r * 200 : r < 0.8 ? 60 + rnd() * 600 : 300 + rnd() * 1500)); }
    let t = durs.reduce((a, b) => a + b, 0);
    for (let i = 1; i <= N; i++) {
      await c.query("insert into issues(id,word,signature,link,currency,amount,country,published_at) values ($1::int,$2,$3,$4,$5,$1::int,$6,now()-($7||' minutes')::interval)",
        [i, words[i - 1], names[i - 1], links[i % links.length], i % 3 === 0 ? 'CAD' : 'USD', i % 3 === 0 ? 'CA' : 'US', String(t)]);
      t -= durs[i - 1];
      const r = rnd(); const likes = Math.floor(r < 0.25 ? 0 : r < 0.7 ? rnd() * 12 : rnd() * 70); const views = Math.floor(20 + rnd() * 400); const msgs = Math.floor(rnd() * 6);
      await c.query("insert into word_likes(issue_id,voter,ip_hash) select $1::int,'demo-'||$1::text||'-'||g,'demo-ip-'||g from generate_series(1,$2::int) g", [i, likes]);
      await c.query("insert into word_views(issue_id,visitor) select $1::int,'demo-'||$1::text||'-'||g from generate_series(1,$2::int) g", [i, views]);
      for (let m = 0; m < msgs; m++) await c.query("insert into comments(issue_id,name,body,ip_hash) values ($1,$2,$3,'demo')", [i, names[(i + m * 7) % names.length], chat[(i + m) % chat.length]]);
    }
  }
  await c.query('commit');
  const top = (await c.query("select id,word,seconds_on_top/3600 h,likes,views,comments,is_current from issue_leaderboard('rank',5)")).rows;
  console.log('issues:', (await c.query('select count(*) from issues')).rows[0].count);
  console.log(top.map((x) => `#${x.id} ${x.word} ${x.h}h L${x.likes} V${x.views} M${x.comments}${x.is_current ? ' (on top)' : ''}`).join('\n'));
  await c.end();
})();
