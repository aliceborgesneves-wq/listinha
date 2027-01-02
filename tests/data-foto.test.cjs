// A data da memória nova vem da foto: JPEG, HEIC do iPhone (dados no fim do arquivo e "Exif" no índice) e fotos sem data.
const test=require("node:test"),A=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const s=fs.readFileSync(path.join(__dirname,"../grupos/js/memorias.js"),"utf8"),i=s.indexOf("async function dataDaFoto");
const dataDaFoto=(0,eval)(`(()=>{${s.slice(i,s.indexOf("const soFotos=",i))};return dataDaFoto})()`);
const L=t=>Buffer.from(t,"latin1");
// Bloco TIFF com DateTimeOriginal (e DateTime, se vier) nos dois jeitos de ordenar os bytes.
function tiff(tirada,le,mudada){
  const b=Buffer.alloc(100),w16=(v,o)=>le?b.writeUInt16LE(v,o):b.writeUInt16BE(v,o),w32=(v,o)=>le?b.writeUInt32LE(v,o):b.writeUInt32BE(v,o);
  const campo=(o,tag,tipo,n,v)=>{w16(tag,o);w16(tipo,o+2);w32(n,o+4);w32(v,o+8)};
  b.write(le?"II":"MM",0);w16(42,2);w32(8,4);w16(mudada?2:1,8);campo(10,0x8769,4,1,38);if(mudada)campo(22,0x0132,2,20,80);
  w16(1,38);campo(40,0x9003,2,20,58);b.write(tirada,58,"latin1");if(mudada)b.write(mudada,80,"latin1");return b}
const jpg=t=>new Blob([L("\xff\xd8\xff\xe1\x00\x70Exif\0\0"),t,Buffer.alloc(3000,7)]);
const heic=t=>new Blob([L("\0\0\0\x18ftypheic\0\0\0\0mif1heic\0\0\0\x15infe\x02\0\0\0\0\x02\0\0Exif\0\0\0\0\x0eiref"),Buffer.alloc(900*1024,7),L("\0\0\0\x06Exif\0\0"),t,Buffer.alloc(500,7)]);
test("JPEG",async()=>{for(const le of [true,false])A.equal(await dataDaFoto(jpg(tiff("2026:11:15 18:30:00",le))),"2026-11-15")});
test("HEIC com os dados longe do começo",async()=>{for(const le of [true,false])A.equal(await dataDaFoto(heic(tiff("2026:11:15 18:30:00",le))),"2026-11-15")});
test("vale o dia em que foi tirada, não o da edição",async()=>A.equal(await dataDaFoto(heic(tiff("2026:11:15 18:30:00",false,"2026:12:20 09:"))),"2026-11-15"));
test("sem data, não inventa",async()=>{A.equal(await dataDaFoto(new Blob([Buffer.alloc(700*1024,7)])),null);A.equal(await dataDaFoto(jpg(tiff("0000:00:00 00:00:00",false))),null);A.equal(await dataDaFoto(jpg(tiff("    :  :     :  :  ",true))),null);A.equal(await dataDaFoto(new Blob([L("II*\0")])),null)});
