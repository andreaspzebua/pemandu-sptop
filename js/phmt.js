/* ============ PANDUAN PH/MT ============
   Dimuat SEBELUM skrip utama index.html; PHMT.pasang() dipanggil tepat sebelum buildForm().
   Isinya membungkus fungsi pemandu (derive, buildSteps, induk, dan lain-lain), jadi skrip utama tidak diubah.
   Setiap langkah atau baris yang dicari dan tidak ketemu dicatat di PHMT.gagal; uji.js memeriksanya setelah revisi rilis digabung.
   Tiap pasangan membuat panduannya sendiri: status k = akun suami, wk = akun istri.
   s.psg = golongan penghasilan pasangan (nonfinal / final / none). */
const PHMT = (() => {
  const pm = s => (s.status === 'k' || s.status === 'wk') && s.phmt === 'ya';
  const KATS = ['nonfinal','final','none'];
  const gagal = [], lapor = x => { if (!gagal.includes(x)) { gagal.push(x); console.warn('PHMT: tidak ketemu: ' + x); } };
  const LS = { get: k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch(e) { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch(e) {} } };

  /* ---- PTKP gabungan menurut golongan penghasilan suami dan istri ---- */
  const MATRIKS = {
    nonfinal:{nonfinal:'KI', final:'K', none:'K'},
    final:{nonfinal:'TK0', final:'-', none:'-'},
    none:{nonfinal:'K', final:'-', none:'-'}};
  function ptkpGab(suami, istri, t){
    const k = (MATRIKS[suami] || {})[istri]; if (!k) return null;
    const code = k === 'K' ? 'K/'+t : k === 'KI' ? 'K/I/'+t : k === 'TK0' ? 'TK/0' : '-/-';
    return {code, amt: ptkpNilai(code)};
  }
  const ptkpNilai = c => c === '-/-' ? 0 : 54e6 + (c[0] === 'K' ? 4.5e6 : 0) + (c.startsWith('K/I') ? 54e6 : 0) + 4.5e6 * +c.slice(-1);

  /* ---- Hitungan L-4 Bagian B ---- */
  const LAPIS = [[60e6,.05],[190e6,.15],[250e6,.25],[4.5e9,.30],[Infinity,.35]];
  function tarif17(pkp){ let sisa = pkp, x = 0; for (const [l, t] of LAPIS) { const d = Math.min(sisa, l); x += d * t; sisa -= d; if (sisa <= 0) break; } return Math.round(x); }
  function hitung(a, b, ptkp){   /* a, b = {n: neto, z: pengurang} */
    const na = Math.max(0, a.n - a.z), nb = Math.max(0, b.n - b.z), gab = na + nb, pkp = Math.floor(Math.max(0, gab - ptkp) / 1000) * 1000, pph = tarif17(pkp);
    return {na, nb, gab, pkp, pph, pa: gab ? Math.round(na / gab * pph) : 0, pb: gab ? Math.round(nb / gab * pph) : 0};
  }

  /* ---- Kalkulator ---- */
  const KOS = () => ({a:{t:'',n:'',z:'',k:''}, b:{t:'',n:'',z:'',k:''}, ptkp:''});
  let KOSPRE = null, C = Object.assign(KOS(), LS.get('spt-pm-calc') || {}), PRE = null;
  { const o = KOS(); ['a','b'].forEach(w => { C[w] = Object.assign(o[w], C[w]); }); }   /* simpanan lama belum punya bruto (t) */
  const num = v => +String(v || '').replace(/\D/g,'') || 0, fmt = v => { const d = String(v || '').replace(/\D/g,'').replace(/^0+(?=\d)/,'').slice(0,14); return d ? (+d).toLocaleString('id-ID') : ''; };
  const rb = n => n.toLocaleString('id-ID');
  const KODES = ['-/-','TK/0','K/0','K/1','K/2','K/3','K/I/0','K/I/1','K/I/2','K/I/3'];
  const ptkpAktif = () => C.ptkp || (PRE ? PRE.code : 'K/I/0');
  const isi = () => num(C.a.n) + num(C.b.n) > 0;
  const hasil = () => { const g = o => ({n:num(o.n), z:num(o.z)}); return hitung(g(C.a), g(C.b), ptkpNilai(ptkpAktif())); };
  const kblb = (p, k) => { const d = p - k; return d > 0 ? 'Kurang bayar '+rb(d) : d < 0 ? 'Lebih bayar '+rb(-d) : 'Nihil'; };
  function hasilRows(){
    const h = hasil(), one = (t, v, c) => `<tr${c || ''}><td>${t}</td><td colspan="2"><b>${v}</b></td></tr>`;
    return {atas: one('Neto gabungan', rb(h.gab)), bawah: one('PKP gabungan', rb(h.pkp)) + one('PPh terutang gabungan', rb(h.pph))
      + `<tr class="hs"><td>PPh ditanggung</td><td><b>${rb(h.pa)}</b></td><td><b>${rb(h.pb)}</b></td></tr>`
      + (C.a.k !== '' || C.b.k !== '' ? `<tr><td>Hasil SPT</td><td>${C.a.k !== '' ? kblb(h.pa, num(C.a.k)) : '-'}</td><td>${C.b.k !== '' ? kblb(h.pb, num(C.b.k)) : '-'}</td></tr>` : '')};
  }
  function kalkHTML(){
    const inp = (who, k, lb) => `<td><input type="text" inputmode="numeric" autocomplete="off" placeholder="0" data-pmi="${who}.${k}" aria-label="${lb} ${who === 'a' ? 'suami' : 'istri'}" value="${fmt(C[who][k])}"></td>`;
    const row = (k, lb, sm) => `<tr><td>${lb}${sm ? `<small>${sm}</small>` : ''}</td>${inp('a',k,lb)}${inp('b',k,lb)}</tr>`, H = hasilRows(), ak = ptkpAktif();
    return `<div class="pmc"><h4>Kalkulator ${L('L-4 Bagian B')}</h4>
      <p class="note-sm">Untuk memperkirakan dan mencocokkan angka Coretax. Angkanya hanya tersimpan di perangkat ini, tidak ikut kode bagikan.</p>
      <table class="pmc-t"><thead><tr><th>Rupiah setahun</th><th>Suami</th><th>Istri</th></tr></thead>
      <tbody>${row('t','Penghasilan bruto','semua penghasilan; tidak memengaruhi hitungan')}${row('n','Penghasilan neto','tidak termasuk yang final dan bukan objek pajak')}${row('z','Zakat dan kompensasi kerugian','bila ada')}</tbody>
      <tbody data-pmo="atas">${H.atas}</tbody>
      <tbody><tr><td>PTKP gabungan<small data-pmo="asal">${asal()}</small></td><td colspan="2"><select data-pmp aria-label="PTKP gabungan">${KODES.map(c => `<option value="${c}"${c === ak ? ' selected' : ''}>${c} = ${rb(ptkpNilai(c))}</option>`).join('')}</select></td></tr></tbody>
      <tbody data-pmo="bawah">${H.bawah}</tbody>
      <tbody>${row('k','Kredit pajak','boleh kosong; untuk melihat kurang atau lebih bayar')}</tbody></table>
      <div class="row"><button type="button" class="pill" data-pmx="contoh">Isi contoh DJP</button><button type="button" class="pill" data-pmx="kosong">Kosongkan</button></div></div>`;
  }
  const asal = () => PRE && ptkpAktif() === PRE.code ? 'sesuai jawaban Anda' : PRE ? 'jawaban Anda: '+PRE.code : '';
  function kalkUpd(){ const H = hasilRows(); document.querySelectorAll('[data-pmcalc]').forEach(b => { ['atas','bawah'].forEach(k => { const e = b.querySelector(`[data-pmo="${k}"]`); if (e) e.innerHTML = H[k]; }); const s = b.querySelector('[data-pmo="asal"]'); if (s) s.textContent = asal(); });
    document.querySelectorAll('[data-pmi]').forEach(e => { if (e !== document.activeElement) { const [w, k] = e.dataset.pmi.split('.'); e.value = fmt(C[w][k]); } });
    document.querySelectorAll('select[data-pmp]').forEach(e => { e.value = ptkpAktif(); }); gbrUpd(); }
  function kalkIsi(){ document.querySelectorAll('#res [data-pmcalc]').forEach(b => { b.innerHTML = kalkHTML(); }); gbrIsi(); }

  /* ---- Angka sendiri di atas gambar L-4 B. Kolomnya memakai data yang sama dengan kalkulator.
     Selama kosong, contoh DJP pada gambar tetap terlihat. SAYA = kolom WAJIB PAJAK (a suami, b istri). Posisi dalam piksel gambar asli 1141 x 629. ---- */
  let SAYA = 'a';
  const adaAngka = () => ['a','b'].some(w => C[w].t || C[w].n || C[w].z) || !!C.ptkp;
  const KOL = [[591,245],[880,245]], LEBAR = [591,534], TG = 40.5;
  const pos = ([x, w], y) => { const H = 629 + bandH(1141, false); return `left:${(x/11.41).toFixed(2)}%;top:${(y/H*100).toFixed(2)}%;width:${(w/11.41).toFixed(2)}%;height:${(TG/H*100).toFixed(2)}%`; };
  const gbrOut = () => { const h = hasil(), me = SAYA === 'a'; return {n2w: me ? h.na : h.nb, n2s: me ? h.nb : h.na, gab:h.gab, pkp:h.pkp, pph:h.pph, w: me ? h.pa : h.pb, s: me ? h.pb : h.pa}; };
  const ptkpTx = c => c+' = '+ptkpNilai(c);
  function gbrHTML(cetak){
    const W = [SAYA, SAYA === 'a' ? 'b' : 'a'], nm = w => w === 'a' ? 'suami' : 'istri', o = gbrOut();
    const inp = (i, k, y, lb) => cetak ? `<span class="pmg-c" style="${pos(KOL[i], y)}">${fmt(C[W[i]][k]) || '0'}</span>` : `<input class="pmg-c" type="text" inputmode="numeric" autocomplete="off" data-pmi="${W[i]}.${k}" aria-label="${lb} ${nm(W[i])}, di gambar" value="${fmt(C[W[i]][k])}" style="${pos(KOL[i], y)}">`;
    const out = (k, p, y, put) => `<span class="pmg-c ${put ? '' : 'ab'}" data-pmg="${k}" style="${pos(p, y)}">${rb(o[k])}</span>`;
    return [0,1].map(i => inp(i,'t',136.5,'Penghasilan bruto') + inp(i,'n',182.5,'Penghasilan neto')).join('')
      + out('n2w',KOL[0],229.5) + out('n2s',KOL[1],229.5,1) + out('gab',LEBAR,302.5)
      + `<span class="pmg-c ki" data-pmg="ptkp" style="${pos(LEBAR,375.5)}">${ptkpTx(ptkpAktif())}</span>`
      + (cetak ? '' : `<select class="pmg-s" data-pmp aria-label="PTKP gabungan, di gambar" style="${pos(LEBAR,375.5)}">${KODES.map(c => `<option value="${c}"${c === ptkpAktif() ? ' selected' : ''}>${c} = ${rb(ptkpNilai(c))}</option>`).join('')}</select>`)
      + out('pkp',LEBAR,421.5) + out('pph',LEBAR,468.5,1) + out('w',LEBAR,515.5) + out('s',LEBAR,562);
  }
  function gbrIsi(){
    document.querySelectorAll('#res .annin > img[src="img/pm-l4b.webp"]').forEach(im => {
      const box = im.parentElement, fig = im.closest('figure'); let l = box.querySelector('.pmg');
      if (!l) { l = document.createElement('div'); l.className = 'pmg'; im.after(l);
        fig.insertAdjacentHTML('beforebegin', '<p class="note-sm pmg-h"><b>Coba dengan angka Anda.</b> Ketik langsung di kolom pada gambar. Di Coretax, neto Anda sendiri terisi otomatis.</p>'); }
      l.innerHTML = gbrHTML(); });
    gbrUpd();
  }
  function gbrUpd(){
    const on = adaAngka(), o = gbrOut();
    document.querySelectorAll('#res .pmg').forEach(l => { l.classList.toggle('live', on);
      l.querySelectorAll('[data-pmg]').forEach(e => { const k = e.dataset.pmg; e.textContent = k === 'ptkp' ? ptkpTx(ptkpAktif()) : rb(o[k]); });
      const cat = [...l.closest('figure').querySelectorAll('p,figcaption')].find(e => /ilustrasi|isian Anda/i.test(e.textContent)); if (cat) cat.textContent = on ? 'Angka dari isian Anda' : 'Angka hanya ilustrasi'; });
  }
  /* Untuk unduhan: kalkulator menjadi tabel angka, atau dibuang bila kosong */
  function kalkCetak(){
    if (!isi()) return ''; const H = hasilRows(), r2 = (t, k) => !C.a[k] && !C.b[k] ? '' : `<tr><td>${t}</td><td>${fmt(C.a[k]) || '0'}</td><td>${fmt(C.b[k]) || '0'}</td></tr>`;
    return `<div class="pmc"><h4>Hitungan ${L('L-4 Bagian B')}</h4><table class="pmc-t"><tbody><tr><td><b>Rupiah setahun</b></td><td><b>Suami</b></td><td><b>Istri</b></td></tr>${r2('Penghasilan bruto','t')}${r2('Penghasilan neto','n')}${r2('Zakat dan kompensasi kerugian','z')}${H.atas}<tr><td>PTKP gabungan</td><td colspan="2"><b>${ptkpAktif()} = ${rb(ptkpNilai(ptkpAktif()))}</b></td></tr>${H.bawah}${r2('Kredit pajak','k')}</tbody></table></div>`;
  }

  /* ---- Langkah khusus PH/MT ---- */
  const S = r => { const w = r.wife; return {p: w ? 'suami' : 'istri', P: w ? 'Suami' : 'Istri', me: w ? 'istri' : 'suami'}; };
  const barisPas = r => { const {p} = S(r); return L(`<div class="note info"><span class="nt">Ada baris milik ${p}?</span><span>Baris penghasilan atau bukti potong ${p} yang ikut muncul di tab L-1 dihapus. Biasanya ini terjadi karena ${p} masih berstatus Tanggungan di Unit Pajak Keluarga.</span></div>`); };
  function ubahLangkah(r, P){
    const {p, P:Pp} = S(r), w = r.wife, g = r.ptkpGab, ph = k => P.find(x => x.k === k), cari = (k, re, nm) => { const a = ph(k), i = a ? a.items.findIndex(x => x.t && !x.save && re.test(x.t)) : -1; if (i < 0) lapor('langkah '+nm); return [a, i]; };
    const ganti = (k, re, nm, f) => { const [a, i] = cari(k, re, nm); if (i >= 0) a.items[i] = f(a.items[i]); };
    const DUKW = 'Portal Saya → Profil Saya → Informasi Umum → Edit → Unit Pajak Keluarga';

    /* Tahap 1 */
    ganti('prep', /^Periksa data keluarga/, 'data keluarga', st => w ? {...st, t:'Periksa data keluarga di akun istri', w:DUKW, flow:null,
        pre:['Data SPT ditarik mengikuti Unit Pajak Keluarga. Bereskan ini sebelum membuat konsep.'],
        seq:[{img:'pm-duk-istri', cap:'Unit Pajak Keluarga di akun istri', hl:[[72.4,88.5,27,10.5,'Status Anda sendiri: <b>Kepala Unit Keluarga Lainnya (PH/MT)</b>. Anak dan tanggungan lain dicatat di akun suami.']]},
          {img:'pm-info-istri', cap:'Informasi Umum di akun istri', hl:[[57.5,66.4,42,3.9,'<b>NIK Kepala Data Unit Keluarga (DUK)</b>: isi NIK suami.'],[57.5,85.2,42,3.9,'<b>Nomor Kartu Keluarga</b>: sesuai KK terbaru.'],[1.4,13.6,29.6,4.6,'Klik <b>Validasi data terbaru ke Dukcapil</b>, centang pernyataan, lalu <b>Submit</b>.']]}], pts:st.pts.slice(-1)}
      : {...st, t:'Periksa data keluarga di akun suami', w:DUKW, flow:null,
        pre:['Bila istri masih berstatus Tanggungan, bukti potongnya ikut masuk ke SPT Anda. Bereskan ini sebelum membuat konsep.'],
        img:'pm-duk-suami', cap:'Ubah Unit Pajak Keluarga, data istri', hl:[[53.3,65.5,46,5.9,'<b>Status Unit Perpajakan</b> istri: <b>Kepala Unit Keluarga Lain</b> (PH atau MT), bukan Tanggungan.']],
        pts:['Anak dan keluarga lain yang Anda tanggung tetap berstatus <b>Tanggungan</b>'+(r.s.tanggungan > 0 ? ', jumlahnya sama dengan jawaban Anda ('+r.s.tanggungan+' orang)' : '')+'. <b>Tanggal Mulai</b>-nya sebelum tahun pajak yang dilaporkan.', ...st.pts.slice(-1)]});
    if (r.s.psg !== 'none') { const [a, i] = cari('prep', /^(Kumpulkan bukti potong|Pastikan memang tidak ada)/, 'bukti potong'); if (i >= 0) a.items.splice(i + 1, 0, {t:'Kerjakan SPT suami dan istri bersamaan', w:'Akun Coretax suami dan akun Coretax istri', pts:[
      'Angka penghasilan '+p+' nanti diisi di SPT Anda, dan sebaliknya. Karena itu <b>jangan lapor dulu</b> sebelum isi kedua SPT cocok.',
      'Yang perlu ditukar: penghasilan bruto setahun dan penghasilan neto setahun.']}); }
    if (r.umkmOK) ganti('prep', /^Buat rekapitulasi omzet bruto usaha/, 'rekap omzet UMKM', st => ({...st, pts:[...st.pts, 'Batas Rp500 juta yang tidak kena pajak berlaku untuk '+MUST('masing-masing suami dan istri')+'. Rekap ini hanya untuk usaha Anda sendiri.']}));

    /* Tahap 3 */
    { const [a, i] = cari('induk', /^Klik Posting SPT/, 'Header'); if (i >= 0) a.items.splice(i + 1, 0, {t:'Bagian A. Pilih status PH atau MT', w:'Induk → A. Identitas Wajib Pajak', img:'pm-a7', lamp:['L-4 Bagian B'],
      hl:[[25.9,72.5,73.8,9,Q('7','Status kewajiban perpajakan suami dan istri')+': <b>Pisah Harta (PH)</b> bila ada perjanjian pisah harta, atau <b>Memilih Terpisah (MT)</b> bila istri memilih melapor sendiri. Pilihannya sama di SPT suami dan istri.'],
        [25.9,86.5,73.8,9.5,Q('8','NIK/NPWP suami/istri')+': terisi otomatis dengan NIK '+p+'.']]}); }
    ganti('induk', /^Bagian B\./, 'Induk B', st => ({...st, pre:['Jawab hanya untuk <b>penghasilan Anda sendiri</b>. Penghasilan '+p+' tidak dimasukkan di bagian ini.', ...(st.pre || [])]}));
    ganti('induk', /^Bagian C\./, 'Induk C', st => ({t:st.t, w:st.w, img:'pm-c', lamp:st.lamp,
      hl:[[60,31.5,12.5,20,Q('3','Pengurang penghasilan neto')+' (zakat atau sumbangan keagamaan wajib Anda sendiri yang belum diperhitungkan di BPA1/BPA2): '+ANS(r.zakat)+'.'+(r.zakat ? ' '+AUTO('L-5 Bagian B') : '')],
        [60,64.2,39.5,11,Q('5','Penghasilan Tidak Kena Pajak (PTKP)')+' terkunci di '+ANS(true,'-/-')+' dengan nilai 0. '+Q('6','Penghasilan Kena Pajak')+' juga 0. PTKP PH/MT dihitung di L-4 Bagian B, jadi terkunci otomatis di sini.'],
        [88.5,87.5,11,11.5,Q('7','PPh terutang')+' terisi otomatis dari L-4 Bagian B.']],
      pts:[Q('8','Pengurang PPh terutang')+': '+ANS(false)+'.']}));
    ganti('induk', /^Bagian H\./, 'Induk H', st => r.angsAsk ? st : {...st, note:{k:'info', t:'Mengapa Tidak', d: r.nol ? 'Tidak ada penghasilan yang dikenai pajak, jadi tidak ada angsuran yang dihitung.' : 'Contoh DJP untuk suami istri karyawan PH/MT juga menjawab Tidak pada ketiganya. SPT Anda kurang bayar setiap tahun? Tanyakan ke KPP apakah perlu mengangsur.'}});

    /* Tahap 4 */
    const lam = ph('lamp');
    ganti('lamp', /^L-1 Bagian C/, 'L-1 C', st => ({...st, pts:[...(st.pts || []), w ? 'Di SPT istri, bagian ini biasanya kosong karena tanggungan tercatat di akun suami.' : 'Istri tidak tampil di sini, karena unit keluarganya terpisah.']}));
    const adaD = lam.items.some(x => /^L-1 Bagian D/.test(x.t || '')), adaE = lam.items.some(x => /^L-1 Bagian E/.test(x.t || ''));
    /* Baris pasangan di Bagian D dan E: pilihan 3 pada kotak "Hapus hanya jika" (HZI di index.html) */
    if (!adaD && !adaE) ganti('lamp', /^L-1 Bagian C/, 'L-1 C', st => ({...st, flow:[...(st.flow || []), {html:barisPas(r)}]}));
    /* L-4 diisi terakhir: neto Anda diambil dari Induk C.2 yang baru terisi setelah lampiran lain selesai */
    const akhir = lam.items.map(x => !!x.save).lastIndexOf(true), tab = [...lam.items].reverse().find(x => x.grp);
    if (akhir < 0 || !tab) lapor('simpan konsep terakhir'); else {
      const tutup = lam.items[akhir], nol = r.s.psg !== 'nonfinal';
      lam.items[akhir] = {...tutup, t:'Tab '+tab.grp+' selesai. Klik <b>Simpan Konsep</b> sebelum pindah ke tab L-4.'};
      lam.items.splice(akhir + 1, 0, {grp:'L-4', d:'Pajak suami dan istri dihitung bersama, lalu dibagi.'},
        {t:'L-4 Bagian B: hitung PPh suami dan istri', w:'Tab L-4 → Bagian B', img:'pm-l4b',
          pre:['Pajak dihitung dari neto gabungan, lalu dibagi sebanding dengan neto masing-masing.'],
          hl:[[51,21,48,7.4,'<b>Penghasilan Bruto</b> suami dan istri: diketik sendiri. Isi seluruh penghasilan setahun, '+MUST('termasuk yang final dan bukan objek pajak')+'.'+(r.s.psg === 'none' ? ' '+Pp+' tidak punya penghasilan sama sekali: isi 0. Bila angka 0 ditolak Coretax, isi 1.' : '')],
            [51,28.6,22.6,15.6,'Neto <b>Anda</b> terisi otomatis dari Induk '+Q('2')+'dan '+Q('4')+'.'],
            [76.6,28.6,22.6,15.6, nol ? 'Neto <b>'+p+'</b>: isi <b>0</b> di kedua baris, karena '+p+(r.s.psg === 'final' ? ' hanya punya penghasilan final.' : ' tidak punya penghasilan yang dikenai pajak.') : 'Neto <b>'+p+'</b>: salin dari Induk SPT '+p+' '+Q('2')+'dan '+Q('4')+'. Penghasilan final dan bukan objek pajak tidak dimasukkan.'],
            [51,59,48,7.4,'<b>PTKP gabungan</b>: '+(g.code === '-/-' ? 'suami dan istri tidak punya penghasilan yang dikenai tarif umum, jadi pajaknya tetap 0 apa pun pilihannya.' : 'pilih '+ANS(true, g.code)+' = '+rp(g.amt)+'. Samakan di SPT '+p+'.')],
            [51,81.2,48,7.4,'<b>PPh yang ditanggung Wajib Pajak</b>: bagian Anda. Terhitung otomatis dan masuk ke Induk '+Q('7')+'.'],
            [51,88.6,48,7.4,'<b>PPh yang ditanggung suami/istri</b>: bagian '+p+'. Terhitung otomatis; di SPT '+p+' angkanya harus sama.']],
          flow:[{html:'<div data-pmcalc></div>'}]},
        {...tutup});
    }

    /* Tahap 5 */
    ganti('lapor', /^Kembali ke Induk/, 'cek angka', st => ({...st, pts:[...(st.pts || []), Q('7','PPh terutang')+' sama dengan bagian Anda di L-4 Bagian B.', r.s.psg === 'none' ? null : 'Angka L-4 Bagian B di SPT suami dan SPT istri sudah cocok.'].filter(Boolean)}));
    ganti('lapor', /^Pernyataan, lalu Bayar dan Lapor/, 'lapor', st => ({...st, pts:[...(st.pts || []), 'Muncul pilihan perpanjangan jangka waktu? Pilih <b>Tidak</b>, kecuali Anda memang mengajukannya.']}));
    return P;
  }

  /* ---- Tautan bagikan: kode rilis ditambah "-p1/2/3" (golongan penghasilan pasangan) ---- */
  let TITIP = '';
  const potong = c => { const m = String(c || '').match(/^(.*?j\d+-[0-9a-z]+)-p([123])\s*$/i); if (!m) return c; TITIP = KATS[m[2] - 1]; return m[1]; };
  const hashBersih = () => { const h = location.hash, b = potong(h); if (b !== h) { try { history.replaceState(null, '', b); } catch(e) { location.hash = b; } } };

  /* ---- Pindah ke panduan pasangan; jawaban tiap akun disimpan ---- */
  function pindah(){
    const s = read(), r = derive(s), lain = s.status === 'k' ? 'wk' : 'k', all = LS.get('spt-pm-akun') || {};
    all[s.status] = {...s, inc:[...s.inc], istri:[]}; LS.set('spt-pm-akun', all);
    const o = {...(all[lain] || {}), status:lain, phmt:'ya', psg:r.wpCat, tanggungan:String(s.tanggungan)};
    const angka = C; resetAll(); C = angka; LS.set('spt-pm-calc', C); LS.set('spt-pm-akun', all);   /* angka kalkulator milik berdua, tidak ikut dikosongkan */ write(o); autoTidy(); sync(); save();
    if (missing(read()).length) { show('pertanyaan'); const q = $('#q2-card'); if (q) q.scrollIntoView({block:'start'}); } else { show('panduan'); window.scrollTo({top: document.querySelector('main').offsetTop - 76}); }
  }

  function pasang(){
    hashBersih(); window.addEventListener('hashchange', hashBersih);   /* terpasang lebih dulu daripada pendengar milik skrip utama */
    Object.assign(IMG, {'pm-l4b':[1141,629],'pm-c':[1148,278],'pm-a7':[1168,258],'pm-duk-suami':[739,633],'pm-duk-istri':[1121,296],'pm-info-istri':[728,807]});
    RINGLAMP['L-4 Bagian B'] = 'PPh suami dan istri, diisi terakhir';

    /* Pertanyaan penghasilan pasangan, di bawah pilihan PH/MT */
    $('#fs-phmt').insertAdjacentHTML('afterend', `<fieldset id="fs-psg" hidden><legend><span id="psg-q">Apa penghasilan istri selama tahun pajak itu?</span>${REQ}</legend>
      <div class="seg">${[['nonfinal','Ada yang tidak final','gaji, pekerjaan bebas, usaha dengan norma atau pembukuan, penghasilan sesekali'],['final','Hanya yang final','usaha UMKM 0,5%, sewa tanah atau bangunan, bunga, saham'],['none','Tidak ada','atau hanya bukan objek pajak, misalnya warisan']].map(o => `<label><input type="radio" name="psg" id="psg-${o[0]}" value="${o[0]}"><span>${o[1]}<small>${o[2]}</small></span></label>`).join('')}</div>
      <p class="note-sm" id="psg-msg" style="margin-top:8px" aria-live="polite"></p></fieldset>`);
    const _read = read; read = function(){ const s = _read(), e = document.querySelector('#f input[name="psg"]:checked'); s.psg = pm(s) && e ? e.value : ''; return s; };
    const _write = write; write = function(s){ _write(s); const e = s.psg && document.getElementById('psg-'+s.psg); if (e) e.checked = true; };
    /* Pertanyaan wajib dihitung seperti SPT biasa: status k tanpa penghasilan istri */
    const _missing = missing; missing = function(s){
      if (!pm(s)) return _missing(s);
      const m = _missing({...s, status:'k', phmt:'tidak', istri:new Set()}).map(x => x[0] === 'incs' ? ['incs','minimal satu jenis penghasilan Anda'] : x);
      if (!s.psg) m.unshift(['fs-psg','penghasilan '+(s.status === 'wk' ? 'suami' : 'istri')]);
      return m;
    };
    const _ptkp = ptkp; ptkp = function(r, t){
      if (!r.phmt) return _ptkp(r, t);
      r.ptkpGab = (r.wife ? ptkpGab(r.s.psg, r.wpCat, t) : ptkpGab(r.wpCat, r.s.psg, t)) || {code:'-/-', amt:0};
      return {code:'-/-', amt:0};
    };
    const _build = buildSteps; buildSteps = function(r){
      if (!r.phmt) return _build(r);
      r.bpa1Own = false; r.onlyBpa1 = false; r.lamps.push('L-4 Bagian B');   /* PTKP Induk tidak dibandingkan dengan BP A1/BP A2 */
      return ubahLangkah(r, _build(r));
    };
    /* Setelah langkah tersusun, r.phmt dimatikan supaya tampilan memakai jalur panduan biasa; r.pm menandai PH/MT */
    const _derive = derive; derive = function(s){ const r = _derive(s); if (r.phmt) { r.pm = true; r.phmt = false; r.ptkp = r.ptkpGab; } return r; };
    const _induk = induk; induk = function(r){
      const R = _induk(r); if (!r.pm) return R;
      const i5 = R.findIndex(x => x[0] === '5'), i1 = R.findIndex(x => x[0] === '1.a'); if (i5 < 0 || i1 < 0) { lapor('baris Induk'); return R; }
      R.splice(i5, 1, ['5, 6','PTKP dan Penghasilan Kena Pajak','-/- dan 0, terkunci','ya'], ['7','PPh terutang','Otomatis dari L-4 Bagian B','ya']);
      R.splice(i1, 0, ['A.7','Status kewajiban perpajakan suami dan istri','PH atau MT','ya']);
      return R;
    };
    const _alerts = alerts; alerts = function(r){
      const A = _alerts(r); if (!r.pm) return A; const {p} = S(r);
      if (r.wpCat === 'nonfinal' && r.s.psg === 'nonfinal' && !A.some(a => /^Potensi kurang bayar/.test(a.t))) A.unshift({k:'bad', t:'Potensi kurang bayar', d:'Pajak Anda dan '+p+' dipotong sendiri-sendiri, sedangkan di SPT dihitung dari penghasilan gabungan dengan tarif progresif. Siapkan dananya.'});
      if (r.usaha || r.bebas || r.bebasDnl || r.bebasL1D) A.push({k:'info', t:'Batas omzet untuk PH/MT', d:'Batas Rp4,8 miliar dihitung dari omzet suami dan istri yang dijumlahkan.'+(r.umkmOK ? ' Batas Rp500 juta yang tidak kena PPh final berlaku untuk masing-masing.' : '')});
      return A;
    };
    const _docs = docs; docs = function(r){
      const D = _docs(r); if (r.pm && r.s.psg !== 'none') { const {p} = S(r); D.splice(1, 0, ['Penghasilan bruto dan neto '+p+' setahun','Dari konsep SPT '+p+', termasuk penghasilan yang final']); } return D;
    };
    const _pred = predictHTML; predictHTML = function(r){
      if (!r.pm || r.wpCat !== 'nonfinal') return _pred(r); const {p} = S(r);
      return `<div class="predict">${r.s.psg === 'nonfinal' ? `<b>Perkiraan untuk jawaban Anda: berpotensi kurang bayar.</b><span>Pajak Anda dan ${p} dipotong sendiri-sendiri, lalu di SPT dihitung dari penghasilan gabungan.</span>` : `<b>Seluruh PPh di ${L('L-4 Bagian B')} menjadi bagian Anda.</b><span>Neto ${p} 0, jadi hasilnya bergantung pada selisih PPh itu dengan pajak yang sudah dipotong atau diangsur.</span>`}<span class="note-sm">Coba angkanya di <a class="jump" href="#panduan" data-pmgo>kalkulator L-4 Bagian B</a>. Angka yang menentukan tetap ${Q('11a')} di Coretax.</span></div>`;
    };
    const _status = statusHTML; statusHTML = function(r){ if (!r.pm) return _status(r); const k = r.ptkp; r.ptkp = {code:'-/-', amt:0}; try { return _status(r); } finally { r.ptkp = k; } };
    const _ring = ringHTML; ringHTML = function(r, d, qr){ const h = _ring(r, d, qr); if (!r.pm) return h;
      const x = h.replace('Ringkasan SPT Tahunan saya','Ringkasan SPT '+S(r).me+', PH/MT').replace('<small>PTKP ','<small>PTKP gabungan '); if (x === h) lapor('judul ringkasan'); return x; };
    const _short = ansShort; ansShort = function(s){ const c = _short(s), i = KATS.indexOf(s.psg); return pm(s) && i >= 0 ? c+'-p'+(i + 1) : c; };
    const _load = ansLoad; ansLoad = function(code){ const c = potong(String(code || '').trim()), t = TITIP; TITIP = ''; const ok = _load(c); if (ok && t) { const e = document.getElementById('psg-'+t); if (e) { e.checked = true; sync(); save(); } } return ok; };
    const _exp = expClone; expClone = function(){ const c = _exp(); c.querySelectorAll('[data-pmcalc]').forEach(b => { b.innerHTML = kalkCetak(); }); c.querySelectorAll('.pmg').forEach(l => { if (adaAngka()) l.innerHTML = gbrHTML(true); else l.remove(); }); c.querySelectorAll('.pmg-h').forEach(x => x.remove()); c.querySelectorAll('.pmbar').forEach(b => b.remove()); return c; };

    const _sync = sync; sync = function(){
      const r = _sync(), s = r.s, on = pm(s), {p} = S(r);
      if (!s.status) { C = KOS(); LS.set('spt-pm-calc', null); LS.set('spt-pm-akun', null); }
      $('#fs-psg').hidden = !on; if (on) $('#wk-box').hidden = true;
      $('#psg-q').textContent = 'Apa penghasilan '+p+' selama tahun pajak itu?';
      PRE = on && s.psg && s.inc.size ? r.ptkpGab : null;
      const beda = r.ptkpGab && KOSPRE !== r.ptkpGab.code; if (PRE && beda) { const dulu = KOSPRE; KOSPRE = PRE.code; if (dulu && C.ptkp) { C.ptkp = ''; LS.set('spt-pm-calc', C); } }
      setH($('#psg-msg'), !on ? '' : 'Tiap pasangan punya panduan sendiri. Panduan ini untuk <b>akun '+S(r).me+'</b>, jadi pertanyaan 2 dan seterusnya dijawab untuk '+S(r).me+' saja.'+(PRE ? ' PTKP gabungan: <b>'+PRE.code+'</b>'+(PRE.amt ? ' ('+rp(PRE.amt)+')' : '')+'.' : ''));
      ['fs-omzet','fs-omzetb'].forEach(id => { const f = document.getElementById(id); let n = f.querySelector('.pm-omz');
        if (on && !n) { n = document.createElement('p'); n.className = 'note-sm pm-omz'; n.textContent = 'PH/MT: untuk batas Rp4,8 miliar, jumlahkan omzet suami dan istri.'; f.appendChild(n); } if (n) n.hidden = !on; });
      if (on && r.ready && !r.blok) $('#sum').textContent = r.nSteps+' langkah · PTKP gabungan '+r.ptkp.code;
      return r;
    };
    const _render = render0; render0 = function(){
      _render(); const r = derive(read()); if (!r.pm || !r.ready || r.blok) return;
      const {p, me} = S(r), el = $('#res'), tl = el.querySelector('.tile small'), ch = el.querySelector('.chips'), pr = el.querySelector('.profile'); if (!tl || !ch || !pr) { lapor('kartu profil'); return; }
      tl.textContent = 'PTKP gabungan '+(r.ptkp.amt ? rp(r.ptkp.amt) : 'tidak dipakai');
      ch.insertAdjacentHTML('afterbegin', '<span class="chip">PH/MT, SPT '+me+'</span>');
      pr.insertAdjacentHTML('afterend', `<div class="pmbar"><p>Panduan ini untuk <b>akun Coretax ${me}</b>. ${p === 'istri' ? 'Istri' : 'Suami'} punya panduan sendiri sesuai penghasilannya. Jawaban Anda tetap tersimpan saat berpindah.</p>
        <div class="row"><button type="button" class="btn go" data-pmpindah>Panduan akun ${p} →</button><button type="button" class="btn ghost" data-pmgo>Buka kalkulator L-4 B</button></div></div>`);
      SAYA = r.wife ? 'b' : 'a'; kalkIsi();
    };

    document.addEventListener('input', e => { const t = e.target; if (!t.dataset || !t.dataset.pmi) return;
      const [who, k] = t.dataset.pmi.split('.'), kanan = t.value.slice(t.selectionStart).replace(/\D/g,'').length; t.value = fmt(t.value); C[who][k] = t.value.replace(/\D/g,'');
      let i = t.value.length, n = kanan; while (i > 0 && n > 0) { i--; if (/\d/.test(t.value[i])) n--; } try { t.setSelectionRange(i, i); } catch(x) {}
      LS.set('spt-pm-calc', C); kalkUpd(); });
    /* Gambar kecil (HP): kolomnya terlalu sempit untuk diketik, jadi pindah ke kolom yang sama di kalkulator */
    document.addEventListener('focusin', e => { const t = e.target; if (!t.closest || !t.closest('.pmg') || !t.dataset.pmi || t.closest('.annin').offsetWidth >= 560) return;
      const k = document.querySelector(`#res .pmc [data-pmi="${t.dataset.pmi}"]`); if (k) { k.focus({preventScroll:true}); k.scrollIntoView({block:'center'}); } });
    document.addEventListener('change', e => { const t = e.target; if (t.dataset && 'pmp' in t.dataset) { C.ptkp = PRE && PRE.code === t.value ? '' : t.value; LS.set('spt-pm-calc', C); kalkUpd(); } });
    document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('[data-pmx],[data-pmpindah],[data-pmgo]'); if (!t) return; e.preventDefault();
      if ('pmpindah' in t.dataset) return pindah();
      if ('pmgo' in t.dataset) { goStep('lamp:L-4 Bagian B: hitung PPh suami dan istri'); const b = document.querySelector('#res [data-pmcalc]'); if (b) b.scrollIntoView({block:'center'}); return; }
      C = t.dataset.pmx === 'contoh' ? {a:{t:'480000000',n:'474000000',z:'',k:'71750000'}, b:{t:'533500000',n:'527500000',z:'',k:'87375000'}, ptkp:'K/I/1'} : KOS(); LS.set('spt-pm-calc', C); kalkIsi(); });
  }
  return {pasang, ptkpGab, ptkpNilai, tarif17, hitung, gagal};
})();
