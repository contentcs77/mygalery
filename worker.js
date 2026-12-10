// Worker: semua rahasia (ADMIN_PASSWORD, SESSION_SECRET) dibaca dari environment Cloudflare, bukan dari kode.
const J=(d,s=200)=>new Response(JSON.stringify(d),{status:s,headers:{"content-type":"application/json"}});
const enc=new TextEncoder();
async function sign(s,k){
  const key=await crypto.subtle.importKey("raw",enc.encode(k),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  return btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign("HMAC",key,enc.encode(s)))));
}
async function mk(env){const e=Date.now()+432e5;return e+"."+await sign(""+e,env.SESSION_SECRET)} // token berlaku 12 jam
async function ok(req,env){
  const [e,s]=(req.headers.get("authorization")||"").slice(7).split(".");
  return !!e&&Date.now()<+e&&s===await sign(e,env.SESSION_SECRET);
}
const DEF={store:"Wi AI Video",logo:"",wa:"6281321031118",interval:5,
  banners:[{title:"Wujudkan Imajinasimu jadi Video",img:"",link:""}],popular:["v1"],
  items:[{id:"v1",title:"Contoh Video",site:"Wi AI Video",url:"https://www.youtube.com/watch?v=dQw4w9WgXcQ",thumb:"",start:43,end:53,ratio:"9/16",cat:"Paket 1",price:150000,old:250000,dur:"10-20 detik",how:"Isi form pemesanan, lalu lanjut ke WhatsApp."}],
  pages:{tentang:"Isi dari panel admin.",hubungi:"Terima kasih sudah mengunjungi kami. Ada kendala atau ingin tanya cara pemesanan? Isi form di bawah.",kebijakan:"",syarat:""},
  prices:[{code:"P1",item:"Paket 1",member:"150000",silver:"140000",gold:"130000",vip:"120000",status:"Aktif"}],
  reviews:[{name:"Pelanggan",text:"Hasilnya bagus dan cepat."}]};

export default{async fetch(req,env){
  const p=new URL(req.url).pathname.slice(5),m=req.method,u=new URL(req.url);
  const site=async()=>JSON.parse(await env.DB.get("site")||"null")||DEF;
  const orders=async()=>JSON.parse(await env.DB.get("orders")||"[]");
  try{
    if(p==="site"&&m==="GET")return J(await site());
    if(p==="login"&&m==="POST"){const b=await req.json();
      return b.password&&b.password===env.ADMIN_PASSWORD?J({token:await mk(env)}):J({error:"Password salah"},401)}
    if(p==="order"&&m==="POST"){
      const b=await req.json(),s=await site(),it=s.items.find(x=>x.id===b.item);
      const name=String(b.name||"").trim().slice(0,60),wa=String(b.wa||"").replace(/\D/g,"").slice(0,16);
      if(!it||!name||wa.length<8)return J({error:"Data belum lengkap"},400);
      const o={code:"WI"+crypto.randomUUID().slice(0,6).toUpperCase(),item:it.id,cat:it.cat,name,wa,
        dur:String(b.dur||"").slice(0,20),ref:String(b.ref||"").slice(0,300),referral:String(b.referral||"").slice(0,40),status:"Menunggu",ts:Date.now()};
      const a=await orders();a.push(o);await env.DB.put("orders",JSON.stringify(a));return J({code:o.code});
    }
    if(p==="track"){ // butuh kode + 4 digit akhir WA, jadi data pelanggan tidak terbuka untuk umum
      const o=(await orders()).find(x=>x.code===(u.searchParams.get("code")||"").toUpperCase().trim());
      const w=(u.searchParams.get("w")||"").trim();
      if(!o||w.length<4||!o.wa.endsWith(w))return J({error:"Pesanan tidak ditemukan"},404);
      const s=await site();return J({title:s.items.find(x=>x.id===o.item)?.title||o.item,dur:o.dur,status:o.status});
    }
    if(p==="stats"){ // hanya angka agregat, tanpa data pribadi
      const a=await orders(),i={},c={};a.forEach(o=>{i[o.item]=(i[o.item]||0)+1;c[o.cat]=(c[o.cat]||0)+1});
      return J({items:Object.entries(i).map(([id,n])=>({id,n})).sort((x,y)=>y.n-x.n).slice(0,10),cats:c});
    }
    if (p === "orders" && m === "POST") {
  const b = await req.json().catch(() => ({}));
  const name = String(b.name ?? b.nama ?? "").trim().slice(0, 60);
  const wa = String(b.wa ?? b.whatsapp ?? b.phone ?? b.telp ?? "").replace(/\D/g, "");
  const item = String(b.item ?? b.id ?? b.paket ?? "").trim();
  const note = String(b.note ?? b.catatan ?? b.msg ?? "").slice(0, 300);
  if (!name || wa.length < 8 || !item) return J({ error: "Data pesanan tidak lengkap" }, 400);
  const s = await site();
  const it = s.items.find((x) => x.id === item);
  const a = await orders();
  const code = "ORD" + Date.now().toString(36).toUpperCase().slice(-6) + Math.floor(Math.random() * 90 + 10);
  a.unshift({
    code, name, wa, item,
    title: it?.title || item, cat: it?.cat || "", price: it?.price || 0, dur: it?.dur || "",
    note, status: "Baru", at: Date.now()
  });
  await env.DB.put("orders", JSON.stringify(a));
  return J({ ok: 1, code });
}

    if(!await ok(req,env))return J({error:"Tidak diizinkan"},401);
    if(p==="site"&&m==="PUT"){const b=await req.json();
      if(!Array.isArray(b.items))return J({error:"Format data salah"},400);
      await env.DB.put("site",JSON.stringify(b));return J({ok:1})}
    if(p==="orders")return J(await orders());
    if(p==="status"&&m==="POST"){const b=await req.json(),a=await orders(),o=a.find(x=>x.code===b.code);
      if(!o)return J({error:"Kode tidak ada"},404);o.status=String(b.status||"").slice(0,30);
      await env.DB.put("orders",JSON.stringify(a));return J({ok:1})}
  }catch(e){return J({error:"Permintaan tidak valid"},400)}
  return J({error:"Tidak ditemukan"},404);
}};
