(function(){
const $=s=>document.querySelector(s),esc=KS.esc;
const C={card:'bg-white rounded-3xl p-6 shadow-lg border-t-8 ',in:'w-full bg-gray-50 border-2 border-gray-200 rounded-xl px-3 py-2 focus:outline-none focus:border-kocak-teal',
b1:'bg-kocak-red hover:bg-[#a64733] text-white font-bold px-4 py-2 rounded-xl transition-colors shadow-md',
b2:'bg-kocak-teal hover:bg-[#5a9a88] text-white font-bold px-4 py-2 rounded-xl transition-colors shadow-md',
b3:'bg-gray-200 hover:bg-gray-300 text-gray-700 font-bold px-3 py-2 rounded-xl transition-colors'};
const ST={pending:'bg-yellow-100 text-yellow-700',diterima:'bg-green-100 text-green-700',ditolak:'bg-red-100 text-red-700'};
const modal=h=>{const m=document.createElement('div');m.className='fixed inset-0 z-[90] bg-black/70 flex items-center justify-center p-4';
 m.innerHTML=`<div class="bg-kocak-bg rounded-3xl border-4 border-kocak-red w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6">${h}</div>`;
 document.body.appendChild(m);m.onclick=e=>{if(e.target===m||e.target.closest('[data-x]'))m.remove()};lucide.createIcons();return m};
const dl=(n,t)=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+t],{type:'text/csv'}));a.download=n;a.click()};

/* ---------- DASHBOARD ---------- */
function dash(){
 const u=Object.entries(KS.users()),n=s=>u.filter(([,x])=>(x._status||'pending')===s).length;
 const st=(l,v,i,c)=>`<div class="${C.card}${c} text-center"><i data-lucide="${i}" class="w-8 h-8 mx-auto mb-2 text-kocak-red"></i><div class="font-display text-4xl text-kocak-dark">${v}</div><div class="text-sm font-bold text-gray-500">${l}</div></div>`;
 const rec=u.sort((a,b)=>(b[1]._at||'').localeCompare(a[1]._at||'')).slice(0,5);
 $('#p-dashboard').innerHTML=`<h2 class="font-display text-3xl text-kocak-dark mb-6">Dashboard</h2>
 <div class="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">${st('Total Pendaftar',u.length,'users','border-kocak-red')}${st('Pending',n('pending'),'clock','border-yellow-400')}${st('Diterima',n('diterima'),'check-circle','border-kocak-teal')}${st('Ditolak',n('ditolak'),'x-circle','border-red-400')}
 ${st('Film Aktif',KS.films().filter(f=>f.status!=='draft').length,'clapperboard','border-kocak-teal')}${st('Dokumentasi',KS.docs().length,'camera','border-kocak-red')}${st('Sudah Check-in',KS.att().length,'scan-line','border-kocak-teal')}${st('Field Form',KS.formConfig().filter(f=>f.type!=='section').length,'list-checks','border-kocak-red')}</div>
 <div class="${C.card}border-gray-100"><h3 class="font-display text-xl text-kocak-dark mb-3">Pendaftar Terbaru</h3>${rec.map(([c,d])=>`<div class="flex justify-between py-2 border-b last:border-0 text-sm"><span class="font-bold">${esc(d.nama||'-')} <span class="text-gray-400 font-normal">${esc(d.instansi||'')}</span></span><span class="font-display tracking-wider text-kocak-teal">${esc(c)}</span></div>`).join('')||'<p class="text-gray-400">Belum ada pendaftar.</p>'}</div>`;
}

/* ---------- PENDAFTAR ---------- */
let q='',fs='';
const rows=()=>Object.entries(KS.users()).map(([c,d])=>({c,d,s:d._status||'pending'})).filter(r=>(!fs||r.s===fs)&&(!q||JSON.stringify(r.d).toLowerCase().includes(q))).sort((a,b)=>(b.d._at||'').localeCompare(a.d._at||''));
function pbody(){const R=rows();$('#pcount').textContent=R.length+' data';
 $('#pb').innerHTML=R.map(({c,d,s})=>`<tr class="hover:bg-kocak-bg/50"><td class="p-3"><span class="bg-gray-200 px-2 py-0.5 rounded font-display tracking-wider text-xs">${esc(c)}</span></td><td class="p-3"><div class="font-bold">${esc(d.nama||'-')}</div><div class="text-xs text-gray-500">${esc(d.instansi||'')}</div></td><td class="p-3">${esc(d.peran==='Lainnya'?d.peran_lainnya:d.peran||'-')}</td><td class="p-3"><select data-c="${esc(c)}" class="${ST[s]} font-bold rounded-lg px-2 py-1">${Object.keys(ST).map(x=>`<option ${x===s?'selected':''}>${x}</option>`).join('')}</select></td><td class="p-3 whitespace-nowrap"><button data-a="det" data-c="${esc(c)}" class="${C.b2}">Detail</button> <button data-a="del" data-c="${esc(c)}" class="${C.b1}">Hapus</button></td></tr>`).join('')||'<tr><td colspan="5" class="p-6 text-center text-gray-400">Tidak ada data</td></tr>'}
function pend(){
 $('#p-pendaftar').innerHTML=`<div class="${C.card}border-kocak-red"><div class="flex flex-wrap gap-2 mb-4 items-center"><h2 class="font-display text-2xl text-kocak-dark mr-auto">Data Pendaftar <span id="pcount" class="text-sm bg-kocak-bg text-kocak-teal px-3 py-1 rounded-full font-body font-bold"></span></h2><input id="pq" placeholder="Cari..." value="${esc(q)}" class="${C.in} !w-44"><select id="pf" class="${C.in} !w-36"><option value="">Semua status</option>${Object.keys(ST).map(s=>`<option ${s===fs?'selected':''}>${s}</option>`).join('')}</select><button id="pcsv" class="${C.b2}">Export CSV</button></div>
 <div class="overflow-x-auto"><table class="w-full text-left text-sm"><thead class="bg-gray-200"><tr>${['Kode','Pendaftar','Peran','Status','Aksi'].map(h=>`<th class="p-3 font-bold text-gray-600">${h}</th>`).join('')}</tr></thead><tbody id="pb" class="divide-y"></tbody></table></div></div>`;
 pbody();
 $('#pq').oninput=e=>{q=e.target.value.toLowerCase();pbody()};
 $('#pf').onchange=e=>{fs=e.target.value;pbody()};
 $('#pb').onchange=e=>{const c=e.target.dataset.c;if(!c)return;const u=KS.users();u[c]._status=e.target.value;KS.saveUsers(u);pbody()};
 $('#pb').onclick=e=>{const b=e.target.closest('[data-a]');if(!b)return;const c=b.dataset.c;
  if(b.dataset.a==='det')det(c);else if(confirm('Hapus pendaftar '+c+'?')){const u=KS.users();delete u[c];KS.saveUsers(u);pbody()}};
 $('#pcsv').onclick=()=>{const R=rows();if(!R.length)return alert('Tidak ada data untuk diexport.');
  const ks=[...new Set(R.flatMap(r=>Object.keys(r.d).filter(k=>k[0]!=='_')))],cfg=KS.formConfig(),lab=k=>cfg.find(f=>f.k===k)?.label||k,
  Q=v=>{v=String(v??'');if(/^\+?\d{6,}$/.test(v))v="'"+v;return'"'+v.replace(/"/g,'""')+'"'};
  dl('Data_Pendaftar_KOCAK.csv',[['Kode','Status','Tanggal Daftar',...ks.map(lab)],...R.map(r=>[r.c,r.s,r.d._at||'',...ks.map(k=>r.d[k])])].map(a=>a.map(Q).join(',')).join('\n'))};
}
function det(c){const u=KS.users(),d=u[c],cfg=KS.formConfig(),ks=Object.keys(d).filter(k=>k[0]!=='_');
 const m=modal(`<h3 class="font-display text-2xl text-kocak-red mb-1">${esc(c)}</h3><p class="text-xs text-gray-500 mb-4">Terdaftar: ${d._at?new Date(d._at).toLocaleString('id-ID'):'-'}</p><form class="space-y-3">${ks.map(k=>`<div><label class="block text-sm font-bold text-gray-600 mb-1">${esc(cfg.find(f=>f.k===k)?.label||k)}</label><input name="${esc(k)}" value="${esc(d[k])}" class="${C.in}"></div>`).join('')}<div class="flex gap-2 justify-end pt-2"><button type="button" data-x class="${C.b3}">Tutup</button><button class="${C.b1}">Simpan Perubahan</button></div></form>`);
 m.querySelector('form').onsubmit=e=>{e.preventDefault();ks.forEach(k=>d[k]=m.querySelector(`[name="${k}"]`).value.trim());KS.saveUsers(u);m.remove();pbody()}}

/* ---------- CRUD GENERIK (form, film, dokumentasi) ---------- */
const slug=s=>String(s).toLowerCase().replace(/[^a-z0-9_]+/g,'_').replace(/^_|_$/g,'');
const S={
 form:{title:'Kelola Field Form Register',get:KS.formConfig,set:KS.saveFormConfig,el:'#form-list',order:1,reset:()=>KS.saveFormConfig(null),check:'label',
  heads:['Pertanyaan','Tipe','Status'],cols:f=>[esc(f.label),f.type,f.type==='section'?'-':f.required?'Wajib':'Opsional'],blank:{type:'text',required:true},
  before:v=>{v.k=slug(v.k||v.label)||'f'+Date.now()},
  fields:[{k:'label',l:'Label / Pertanyaan'},{k:'k',l:'Kunci data (huruf kecil, tanpa spasi; kosongkan = otomatis)'},{k:'type',l:'Tipe',t:'select',o:['text','tel','email','number','date','textarea','select','radio','checkbox','time','url','section']},{k:'help',l:'Keterangan tambahan',t:'textarea'},{k:'placeholder',l:'Placeholder'},{k:'big',l:'Judul besar (khusus tipe section)'},{k:'options',l:'Opsi pilihan (satu per baris; untuk select/radio)',t:'lines'},{k:'required',l:'Wajib diisi',t:'check'},{k:'other',l:'Tambah opsi "Yang lain:" (radio)',t:'check'},{k:'showIf',l:'Tampil hanya jika field lain bernilai tertentu (opsional)',t:'cond'}]},
 film:{onSave:(o,v)=>{if(o.stream&&v.stream!==o.stream)KS.delStream(o.stream);if(o.r2&&v.r2!==o.r2)KS.delR2(o.r2)},onDel:f=>{if(f.stream)KS.delStream(f.stream);if(f.r2)KS.delR2(f.r2)},title:'Kelola Film',get:KS.films,set:KS.saveFilms,el:'#p-film',check:'judul',single:'featured',
  heads:['Film','Kategori','Status'],cols:f=>[`<b>${esc(f.judul)}</b>${f.featured?' ⭐':''}<div class="text-xs text-gray-500">${esc(f.sekolah||'')}</div>`,esc(f.genre),f.status==='draft'?'Draft':'Aktif'],blank:{genre:'Drama',status:'aktif',crew:[]},
  fields:[{k:'judul',l:'Judul'},{k:'sekolah',l:'Sekolah / Asal'},{k:'sutradara',l:'Sutradara'},{k:'talent',l:'Talent'},{k:'genre',l:'Kategori / Genre'},{k:'tahun',l:'Tahun'},{k:'durasi',l:'Durasi (mis. 15 menit)'},{k:'status',l:'Status',t:'select',o:['aktif','draft']},{k:'sinopsis',l:'Sinopsis',t:'textarea'},{k:'poster',l:'Poster / thumbnail (URL atau link Google Drive)'},{k:'trailerUrl',l:'Link trailer (Drive / YouTube)'},{k:'videoUrl',l:'Link film penuh (Drive / YouTube)'},{k:'r2',l:'Atau upload film langsung (MP4, disimpan di Cloudflare R2; link tayang kedaluwarsa)',t:'upload'},{k:'crew',l:'Daftar kru (satu per baris, format "Jabatan: Nama")',t:'lines'},{k:'featured',l:'Jadikan film sorotan (hero)',t:'check'}]},
 dok:{title:'Kelola Dokumentasi',get:KS.docs,set:KS.saveDocs,el:'#p-dok',check:'judul',
  heads:['Kegiatan','Tanggal','Link'],cols:d=>[`<b>${esc(d.judul)}</b>`,esc(d.tanggal),d.link?'✓':'-'],blank:{galeri:[]},
  fields:[{k:'judul',l:'Judul kegiatan'},{k:'tanggal',l:'Tanggal (teks, mis. 18 September 2026)'},{k:'ringkasan',l:'Cuplikan / highlight',t:'textarea'},{k:'cover',l:'Foto cover (URL atau link Drive)'},{k:'galeri',l:'Galeri mini (satu URL foto per baris)',t:'lines'},{k:'link',l:'Link dokumentasi lengkap (Drive / arsip)'}]}
};
const fin=(f,v)=>f.t==='check'?`<label class="flex items-center gap-2 font-bold text-gray-700"><input type="checkbox" name="${f.k}" ${v?'checked':''} class="w-5 h-5 accent-[#cc5b43]"> ${f.l}</label>`
 :`<label class="block text-sm font-bold text-gray-600 mb-1">${f.l}</label>`+(f.t==='textarea'||f.t==='lines'?`<textarea name="${f.k}" rows="${f.t==='lines'?5:3}" class="${C.in}">${esc(f.t==='lines'?(v||[]).join('\n'):v)}</textarea>`
 :f.t==='select'?`<select name="${f.k}" class="${C.in}">${f.o.map(o=>`<option ${o===v?'selected':''}>${o}</option>`).join('')}</select>`
 :f.t==='cond'?`<div class="flex gap-2"><input name="ck" placeholder="kunci field, mis. peran" value="${esc(v?.k)}" class="${C.in}"><input name="cv" placeholder="bernilai, mis. FILMMAKER" value="${esc(v?.v)}" class="${C.in}"></div>`
 :f.t==='upload'?`<input type="hidden" name="${f.k}" value="${esc(v)}"><input type="file" accept="video/*" data-up class="${C.in}"><p data-upst class="text-sm font-bold mt-1 ${v?'text-kocak-teal':'text-gray-400'}">${v?'✓ Video sudah terunggah. Pilih file lain untuk menggantinya.':'Belum ada video. Pakai MP4 (H.264) agar bisa diputar di semua browser; maksimum sekitar 5 GB.'}</p>`
 :`<input name="${f.k}" value="${esc(v)}" class="${C.in}">`);
async function upload(inp,m){const f=inp.files[0];if(!f)return;
 const st=m.querySelector('[data-upst]'),hid=m.querySelector('[name="r2"]'),say=(t,c)=>{st.className='text-sm font-bold mt-1 '+c;st.textContent=t};
 m.dataset.busy=1;say('Menyiapkan unggahan…','text-gray-600');
 try{const ext=(f.name.split('.').pop()||'mp4').toLowerCase().replace(/[^a-z0-9]/g,'').slice(0,4)||'mp4';
  const {url,key}=await KS.r2Upload(ext);
  await new Promise((ok,no)=>{const x=new XMLHttpRequest();x.open('PUT',url);x.setRequestHeader('Content-Type',f.type||'video/mp4');
   x.upload.onprogress=e=>e.lengthComputable&&say('Mengunggah '+Math.round(e.loaded/e.total*100)+'% … jangan tutup halaman ini','text-gray-600');
   x.onload=()=>x.status<300?ok():no(new Error('R2 menolak unggahan ('+x.status+'). Cek CORS bucket.'));
   x.onerror=()=>no(new Error('Gagal terhubung ke R2. Cek CORS bucket.'));x.send(f)});
  hid.value=key;say('✓ Terunggah. Klik Simpan.','text-kocak-teal')}
 catch(e){say('Gagal: '+e.message,'text-red-500')}
 delete m.dataset.busy}
function readForm(sch,m,old){const o={...old},g=n=>m.querySelector(`[name="${n}"]`);
 sch.forEach(f=>{if(f.t==='check')o[f.k]=g(f.k).checked;else if(f.t==='lines')o[f.k]=g(f.k).value.split('\n').map(s=>s.trim()).filter(Boolean);
 else if(f.t==='cond'){const k=g('ck').value.trim(),v=g('cv').value.trim();o[f.k]=k&&v?{k,v}:undefined}else o[f.k]=g(f.k).value.trim()});return o}
function edit(n,i){const s=S[n],L=s.get(),o=i<0?{id:Date.now(),...s.blank}:L[i];
 const m=modal(`<h3 class="font-display text-2xl text-kocak-red mb-4">${i<0?'Tambah':'Edit'} Data</h3><form class="space-y-3">${s.fields.map(f=>`<div>${fin(f,o[f.k])}</div>`).join('')}<div class="flex gap-2 justify-end pt-2"><button type="button" data-x class="${C.b3}">Batal</button><button class="${C.b1}">Simpan</button></div></form>`);
 m.querySelectorAll('[data-up]').forEach(x=>x.onchange=()=>upload(x,m));
 m.querySelector('form').onsubmit=e=>{e.preventDefault();if(m.dataset.busy)return alert('Tunggu unggahan video selesai.');const v=readForm(s.fields,m,o);if(s.onSave)s.onSave(o,v);
  if(!v[s.check])return alert('Kolom "'+s.check+'" wajib diisi.');
  if(s.before)s.before(v);if(s.single&&v[s.single])L.forEach(x=>x[s.single]=false);
  i<0?L.push(v):L[i]=v;s.set(L);m.remove();crud(n)}}
function crud(n){const s=S[n],P=$(s.el),L=s.get();
 P.innerHTML=`<div class="${C.card}border-kocak-teal"><div class="flex flex-wrap gap-2 mb-4 items-center"><h2 class="font-display text-2xl text-kocak-dark mr-auto">${s.title}</h2><button data-a="add" class="${C.b1}">+ Tambah</button>${s.reset?`<button data-a="reset" class="${C.b3}">Reset ke default</button>`:''}</div>
 <div class="overflow-x-auto"><table class="w-full text-left text-sm"><thead class="bg-gray-200"><tr>${['#',...s.heads,'Aksi'].map(h=>`<th class="p-3 font-bold text-gray-600">${h}</th>`).join('')}</tr></thead><tbody class="divide-y">${L.map((x,i)=>`<tr class="hover:bg-kocak-bg/50"><td class="p-3 text-gray-400">${i+1}</td>${s.cols(x).map(c=>`<td class="p-3">${c}</td>`).join('')}<td class="p-3 whitespace-nowrap">${s.order?`<button data-a="up" data-i="${i}" class="${C.b3}">↑</button> <button data-a="dn" data-i="${i}" class="${C.b3}">↓</button> `:''}<button data-a="edit" data-i="${i}" class="${C.b2}">Edit</button> <button data-a="del" data-i="${i}" class="${C.b1}">Hapus</button></td></tr>`).join('')||'<tr><td colspan="9" class="p-6 text-center text-gray-400">Belum ada data</td></tr>'}</tbody></table></div></div>`;
 P.onclick=e=>{const b=e.target.closest('[data-a]');if(!b)return;const a=b.dataset.a,i=+b.dataset.i;
  if(a==='add')edit(n,-1);else if(a==='edit')edit(n,i);
  else if(a==='del'){if(confirm('Hapus data ini? (video di Cloudflare ikut dihapus)')){s.onDel&&s.onDel(L[i]);L.splice(i,1);s.set(L);crud(n)}}
  else if(a==='reset'){if(confirm('Kembalikan form ke susunan default?')){s.reset();crud(n)}}
  else{const j=a==='up'?i-1:i+1;if(L[j]){[L[i],L[j]]=[L[j],L[i]];s.set(L);crud(n)}}};
 lucide.createIcons()}

/* ---------- PENGATURAN FORM (judul, deskripsi, lokasi, dll) ---------- */
const MF=[['judul','Judul form','text'],['deskripsi','Deskripsi (baris kosong = paragraf baru; **teks** = tebal)','textarea'],['tanggal','Tanggal acara','text'],['waktu','Waktu','text'],['lokasi','Nama lokasi','text'],['alamat','Alamat lengkap','text'],['maps','Link Google Maps','text'],['catatan','Catatan / syarat (satu per baris)','textarea'],['narahubung','Narahubung','textarea'],['persetujuan','Teks kotak persetujuan (kosongkan = tanpa kotak)','text'],['tombol','Teks tombol kirim','text'],['suksesJudul','Judul setelah mendaftar','text'],['suksesPesan','Pesan setelah mendaftar','textarea'],['lookup','Field verifikasi ambil-ulang tiket (kunci field, pisahkan koma; kosongkan = fitur mati)','text'],['pesanTutup','Pesan jika pendaftaran ditutup','text']];
function metaView(){const m=KS.meta();
 $('#meta-box').innerHTML=`<div class="${C.card}border-kocak-red"><div class="flex flex-wrap gap-2 items-center mb-4"><h2 class="font-display text-2xl text-kocak-dark mr-auto">Pengaturan Form</h2><a href="register.html" target="_blank" class="${C.b3}">Lihat form ↗</a></div>
 <label class="flex items-center gap-2 font-bold text-gray-700 mb-4"><input type="checkbox" id="m-tutup" ${m.tutup?'checked':''} class="w-5 h-5 accent-[#cc5b43]"> Tutup pendaftaran (form tidak bisa diisi)</label>
 <form id="meta-form" class="grid sm:grid-cols-2 gap-3">${MF.map(([k,l,t])=>`<div class="${t==='textarea'?'sm:col-span-2':''}"><label class="block text-sm font-bold text-gray-600 mb-1">${l}</label>${t==='textarea'?`<textarea name="${k}" rows="3" class="${C.in}">${esc(m[k])}</textarea>`:`<input name="${k}" value="${esc(m[k])}" class="${C.in}">`}</div>`).join('')}<div class="sm:col-span-2 text-right"><button class="${C.b1}">Simpan Pengaturan</button></div></form></div>`;
 $('#meta-form').onsubmit=e=>{e.preventDefault();const v={tutup:$('#m-tutup').checked};MF.forEach(([k])=>v[k]=e.target.elements[k].value.trim());KS.saveMeta(v);alert('Pengaturan form disimpan.')}}

/* ---------- TAB & LOGIN ---------- */
const T=[['dashboard','Dashboard','layout-dashboard',dash],['pendaftar','Pendaftar','users',pend],['form','Form Register','list-checks',()=>{$('#p-form').innerHTML='<div id="meta-box"></div><div id="form-list" class="mt-6"></div>';metaView();crud('form')}],['film','Film','clapperboard',()=>crud('film')],['dok','Dokumentasi','camera',()=>crud('dok')],['presensi','Presensi','scan-line',()=>{}]];
$('#tabs').innerHTML=T.map(([k,l,i])=>`<button data-tab="${k}" class="flex items-center whitespace-nowrap px-3 py-2 rounded-xl font-bold transition-colors"><i data-lucide="${i}" class="w-4 h-4 mr-2"></i>${l}</button>`).join('')+`<button id="logout" class="ml-auto flex items-center whitespace-nowrap px-3 py-2 rounded-xl font-bold text-gray-500 hover:bg-gray-200"><i data-lucide="log-out" class="w-4 h-4 mr-2"></i>Keluar</button>`;
function show(t){document.querySelectorAll('[data-panel]').forEach(p=>p.style.display=p.id==='p-'+t?'':'none');
 document.querySelectorAll('#tabs [data-tab]').forEach(b=>b.className='flex items-center whitespace-nowrap px-3 py-2 rounded-xl font-bold transition-colors '+(b.dataset.tab===t?'bg-kocak-teal text-white':'text-kocak-red hover:bg-kocak-red/10'));
 (t==='dashboard'||t==='pendaftar'?KS.refresh():Promise.resolve()).then(()=>{T.find(x=>x[0]===t)[3]();lucide.createIcons()})}
$('#tabs').onclick=e=>{const b=e.target.closest('[data-tab]');if(b)show(b.dataset.tab);if(e.target.closest('#logout')){KS.logout();location.reload()}};
function enter(){const l=$('#login');if(l)l.remove();show('dashboard');window.renderTable&&renderTable();window.startScanner&&startScanner()}
KS.ready.then(()=>{if(KS.isAuth())enter();else{document.querySelectorAll('[data-panel]').forEach(p=>p.style.display='none');
 $('#login-form').onsubmit=async e=>{e.preventDefault();(await KS.login($('#login-pw').value))?enter():$('#login-err').classList.remove('hidden')}}});
})();
