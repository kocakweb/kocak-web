/* KOCAK Store - klien data bersama index.html, REGISTER/register.html, REGISTER/admin.html.
   Semua data disimpan di server (api/kocak.js + Upstash Redis). Cache di memori agar kode halaman tetap sinkron.
   Jika API tidak terjangkau (mis. membuka file langsung), halaman memakai data bawaan di bawah. */
(function(){
const DEFAULT_FORM=[
{k:'peran',label:'PILIH YANG SESUAI SAMA KAMU',help:'(jika filmmaker maka tuliskan judul film yang akan di tayangkan KOCAK Temu #2 pada kolom yang tersedia)',type:'radio',required:true,options:['FILMMAKER','AKTIFIS','APRESIATOR','PELAJAR','PENONTON UMUM'],other:true},
{k:'judul_film',label:'Judul Film (Khusus Filmmaker)',type:'text',required:true,placeholder:'Masukkan judul film karya kamu',showIf:{k:'peran',v:'FILMMAKER'}},
{k:'sec1',type:'section',label:'KOCAK TEMU #2',big:'SEE YOU ^_^',help:'Lengkapi data diri kamu di bawah ini ya!'},
{k:'nama',label:'NAMA LENGKAP',type:'text',required:true,placeholder:'Jawaban Anda'},
{k:'instansi',label:'ASAL INSTANSI',type:'text',required:true,placeholder:'Sekolah / Kampus / Komunitas'},
{k:'telepon',label:'NO TELEPON',type:'tel',required:true,placeholder:'Contoh: 081234567890'},
{k:'medsos',label:'MEDIA SOSIAL',type:'text',required:true,placeholder:'Username Instagram / Tiktok'}
];
const DEFAULT_FILMS=[
            { 
                id: 101, 
                judul: "Dalam Gaung Namamu", 
                sekolah: "SMK BOPKRI 1 YOGYAKARTA", 
                sutradara: "Emanuel Putra Pratama", 
                talent: "Nofinda Saputri, Kalyana Sanita C", // <-- GANTI NAMA TALENTNYA DI SINI
                genre: "Drama", 
                sinopsis: "Dalam Gaung Namamu menceritakan tentang ketergantungan emosional seorang remaja bernama Novel pada kecerdasan buatan (AI) akibat rasa kesepian dan kekecewaan terhadap lingkungan sekitarnya.", 
                poster: "https://lh3.googleusercontent.com/d/1ro-t_5Tq5VN7EdhtWryKZahHnnu71zAn", 
                featured: true, 
                trailerUrl: "https://drive.google.com/file/d/1LPzSC37CZA886W1tT5uRtF2AfAtdrKWI/preview?autoplay=1&mute=1",
                videoUrl: "https://drive.google.com/file/d/1h4_CNE5OVNPB1m-sXnijf1NSAgsPI1HM/preview?autoplay=1",
                crew: [
                    "Producer: Wahyu Putra Pratama, S. Pd",
                    "Line Producer: Jonathan Lionel Sudarsono",
                    "Producer Assistant: Keyzha Aurelita Putri Bantilan",
                    "1st Assistant Director: Margareta Gracia Cahaya Hermanto",
                    "2nd Assistant Director: Dinda Ardaneswari Paramarta Putri",
                    "Director Of Photography: Aderyo Bagus Sadewa",
                    "1st Assistant Camera: Bonifasius Arjuna Zakhy Admadja",
                    "Gaffer: Reverly Immanuel Kilapong",
                    "Best Boy: Revaldi Putra Pradana, Pondang Aritama Purba",
                    "Art Director: Pashya Noel Saputra",
                    "Set Dresser & Prop Buyer: Yoel Khen Adelio Kuncoro, Messio Aji Wiratama, Joshua Victorian Saputra Aji",
                    "Sound Recordist: Anang Helsa Saputra",
                    "Boom Operator: Laurensius Antonius Songkares Padi Male",
                    "Sound Post: Alexander Jonathan Nugroho",
                    "Make Up & Wardrobe: Yosefin Eunike Cahyaningtyas, Lovelyn Vania Jasmine Paramitha",
                    "Script Continuity: Michael Devano Christian Putra",
                    "Visual Continuity: Fransiskus Xaverius Visco Valentino",
                    "Clapper: Henry David Artanto",
                    "Digital Imaging Technician: Yohanes Descastillo Remanda",
                    "Offline Editor: Alfonsus Richard Putra Pratama",
                    "Online Editor: Alfonsus Richard Putra Pratama, Thomas Dianjagad Tumaritis Ansoko"
                ]
            },
        ];
const DEFAULT_DOCS=[
{id:1,judul:'KOCAK TEMU#1',tanggal:'11 September 2026',cover:'https://lh3.googleusercontent.com/d/1t5qRw1dV9eNUMqty45lk1jXxFa3QOxAk',ringkasan:'Pemutaran 3 Film Pendek Pelajar.\nDiskusi pasca pemutaran.\nSesi QnA dengan Sutradara pelajar.',galeri:['https://lh3.googleusercontent.com/d/1sVh9wlfA42daqopGynjUfpg5ZRZsxyXI','https://lh3.googleusercontent.com/d/1jfwS0MFdDXhJET86MDgHdJZP28biwb03','https://lh3.googleusercontent.com/d/1T-OulmQGWuGjOiLzXvWefSuSlIQVf7T1'],link:'https://drive.google.com/drive/u/0/folders/1CsZQmRo13g56d0CYydRRF_hRTXtELUat'},
{id:2,judul:'KOCAK TEMU#2',tanggal:'18 September 2026',cover:'https://lh3.googleusercontent.com/d/1_KKzezqzMkYdCNvhba6SIwq-ogD0FT2E',ringkasan:'Rangkaian acara meliputi pemutaran 4 film pendek pelajar, dilanjutkan dengan diskusi interaktif, serta ditutup dengan sesi tanya jawab (QnA) eksklusif bersama keempat sutradara.',galeri:['https://lh3.googleusercontent.com/d/16aLi93vlQtViZfI1bjtrSrZg5HeE-19R','https://lh3.googleusercontent.com/d/1alXzJ0pYacYtZpFX-4VPBmWipbcYPsLf','https://lh3.googleusercontent.com/d/13mUss9_0u6Qz4o-YWkgKTq1i0g5ZpyHm'],link:'https://drive.google.com/drive/u/0/folders/1wozSebZAbBJ9iIpIh1jviFlYMYz_g62z'}
];
const DEFAULT_META={
 "judul": "PENDAFTARAN TEMU KOCAK #2",
 "deskripsi": "**KOCAK (KOnco Cinema AKrab)** adalah bidang kerja perfilman antarpelajar dibuat untuk calon sineas yang masih duduk di bangku SMP, SMA/SMK/MA-sederajat di Daerah Istimewa Yogyakarta. KOCAK mengajak mengapresiasi karya sinema pelajar yang \"dianggurin sayang\", sehingga film-film ini bertemu dengan penontonnya.\n\n**Temu KOCAK** merupakan acara yang di inisiasi oleh Community Forum JAFF berupa screening film karya pelajar SMP, SMA/SMK/MA-sederajat di Daerah Istimewa Yogyakarta, workshop, games, dan lain sebagainya. Dengan adanya acara ini dapat mempertemukan antar pelajar untuk saling mengenal dan menjadi tempat berjejaring satu sama lain.",
 "tanggal": "18 September 2026",
 "waktu": "18.30 s.d. 21.00",
 "lokasi": "BSM Rental Yogyakarta",
 "alamat": "Jl. Sukonandi No.3, Semaki, Kec. Umbulharjo, Kota Yogyakarta, Daerah Istimewa Yogyakarta 55166",
 "maps": "https://share.google/AnWC8FBaG2Vce4j8j",
 "catatan": "1. Tidak boleh memasuki ruangan lain selain ruang screening.",
 "narahubung": "Finda (+62 85-8635-2398)",
 "persetujuan": "Saya sepakat dengan note acara",
 "tombol": "Kirim",
 "suksesJudul": "Pendaftaran Berhasil!",
 "suksesPesan": "Terima kasih telah mendaftar Temu KOCAK #2. Sampai jumpa di lokasi!",
 "lookup": "telepon,nama",
 "tutup": false,
 "pesanTutup": "Mohon maaf, pendaftaran sudah ditutup."
};
const API='/api/kocak';
let token=sessionStorage.getItem('kocak_token')||'';
const D={users:{},att:[],films:null,docs:null,cfg:null,meta:null};
const call=async(a,body)=>{
 const r=await fetch(API+'?a='+a,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:body?JSON.stringify(body):undefined});
 const j=await r.json().catch(()=>({}));
 if(r.status===401&&token){token='';sessionStorage.removeItem('kocak_token');if(a==='save')alert('Sesi habis, silakan login ulang.');location.reload()}
 if(!r.ok)throw new Error(j.error||r.status);return j};
const load=async()=>{try{const j=await call('data'+(token?'&admin=1':''));D.films=j.films;D.docs=j.docs;D.cfg=j.cfg;D.meta=j.meta;
 if(j.users){D.users=j.users;D.att=Object.values(j.att).sort((x,y)=>(y.ts||0)-(x.ts||0))}}catch(e){console.warn('API tidak terjangkau, memakai data bawaan:',e.message)}};
const push=b=>call('save',b).catch(e=>alert('Gagal menyimpan ke server: '+e.message));
const diff=(o,n)=>{const set={},del=[];for(const k in n)if(JSON.stringify(n[k])!==JSON.stringify(o[k]))set[k]=n[k];for(const k in o)if(!(k in n))del.push(k);return{set,del}};
const byCode=a=>Object.fromEntries(a.map(x=>[x.code,x]));
const clone=o=>JSON.parse(JSON.stringify(o));
window.KS={
esc:s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),
img(u){const m=String(u||'').match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=view&)?id=)([-\w]+)/);return m?'https://lh3.googleusercontent.com/d/'+m[1]:(u||'')},
vid(u,mute){if(!u)return'';u=String(u).trim();let m,b;
 if(/\/preview|\/embed\//.test(u))b=u.split('?')[0];
 else if(m=u.match(/drive\.google\.com\/(?:file\/d\/|open\?id=)([-\w]+)/))b='https://drive.google.com/file/d/'+m[1]+'/preview';
 else if(m=u.match(/(?:youtu\.be\/|v=)([-\w]{11})/))b='https://www.youtube.com/embed/'+m[1];
 else return u;
 return b+'?autoplay=1'+(mute?'&mute=1':'')},
ready:load(),refresh:load,
users:()=>clone(D.users),
saveUsers(o){const d=diff(D.users,o);D.users=clone(o);push({users:d})},
att:()=>D.att.slice(),
saveAtt(a){const d=diff(byCode(D.att),byCode(a));D.att=a.slice();push({att:d})},
formConfig:()=>D.cfg||DEFAULT_FORM,saveFormConfig(v){D.cfg=v||null;push({cfg:v||null})},
films:()=>D.films||DEFAULT_FILMS,saveFilms(v){D.films=v;push({films:v})},
docs:()=>D.docs||DEFAULT_DOCS,saveDocs(v){D.docs=v;push({docs:v})},
meta:()=>({...DEFAULT_META,...(D.meta||{})}),saveMeta(v){D.meta=v;push({meta:v})},
findTicket:async d=>(await call('lookup',{data:d})).tickets,
play:id=>call('play&id='+encodeURIComponent(id)),
r2Upload:ext=>call('r2up&ext='+ext),
delR2:key=>call('delstream',{r2:key}).catch(e=>console.warn('Gagal hapus file film:',e.message)),
delStream:uid=>call('delstream',{uid}).catch(e=>console.warn('Gagal hapus video di Cloudflare:',e.message)),
authHeaders:()=>token?{Authorization:'Bearer '+token}:{},
register:async data=>(await call('register',{data})).code,
async login(pw){try{const j=await call('login',{password:pw});token=j.token;sessionStorage.setItem('kocak_token',token);await load();return true}catch(e){return false}},
isAuth:()=>!!token,
logout(){token='';sessionStorage.removeItem('kocak_token')}
};
})();
