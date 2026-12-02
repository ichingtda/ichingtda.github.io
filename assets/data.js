/* Dilden bağımsız veri: trigramlar ve King Wen numaraları. Bitler alttan üste b0..b5 */
'use strict';
const TRIGRAMS = {
 "100": {
  "name": "Zhen",
  "symbol": "☳"
 },
 "101": {
  "name": "Li",
  "symbol": "☲"
 },
 "110": {
  "name": "Dui",
  "symbol": "☱"
 },
 "111": {
  "name": "Qian",
  "symbol": "☰"
 },
 "000": {
  "name": "Kun",
  "symbol": "☷"
 },
 "010": {
  "name": "Kan",
  "symbol": "☵"
 },
 "001": {
  "name": "Gen",
  "symbol": "☶"
 },
 "011": {
  "name": "Xun",
  "symbol": "☴"
 }
};
const HEXAGRAM_TABLE = {"111_111":{"num":1,"name":"Qian"},"000_000":{"num":2,"name":"Kun"},"100_010":{"num":3,"name":"Zhun"},"010_001":{"num":4,"name":"Meng"},"111_010":{"num":5,"name":"Xu"},"010_111":{"num":6,"name":"Song"},"010_000":{"num":7,"name":"Shi"},"000_010":{"num":8,"name":"Bi"},"111_011":{"num":9,"name":"Xiao Chu"},"110_111":{"num":10,"name":"Lü"},"111_000":{"num":11,"name":"Tai"},"000_111":{"num":12,"name":"Pi"},"101_111":{"num":13,"name":"Tong Ren"},"111_101":{"num":14,"name":"Da You"},"001_000":{"num":15,"name":"Qian"},"000_100":{"num":16,"name":"Yu"},"100_110":{"num":17,"name":"Sui"},"011_001":{"num":18,"name":"Gu"},"110_000":{"num":19,"name":"Lin"},"000_011":{"num":20,"name":"Guan"},"100_101":{"num":21,"name":"Shi He"},"101_001":{"num":22,"name":"Bi"},"000_001":{"num":23,"name":"Bo"},"100_000":{"num":24,"name":"Fu"},"100_111":{"num":25,"name":"Wu Wang"},"111_001":{"num":26,"name":"Da Chu"},"100_001":{"num":27,"name":"Yi"},"011_110":{"num":28,"name":"Da Guo"},"010_010":{"num":29,"name":"Kan"},"101_101":{"num":30,"name":"Li"},"001_110":{"num":31,"name":"Xian"},"011_100":{"num":32,"name":"Heng"},"001_111":{"num":33,"name":"Dun"},"111_100":{"num":34,"name":"Da Zhuang"},"000_101":{"num":35,"name":"Jin"},"101_000":{"num":36,"name":"Ming Yi"},"101_011":{"num":37,"name":"Jia Ren"},"110_101":{"num":38,"name":"Kui"},"001_010":{"num":39,"name":"Jian"},"010_100":{"num":40,"name":"Xie"},"110_001":{"num":41,"name":"Sun"},"100_011":{"num":42,"name":"Yi"},"111_110":{"num":43,"name":"Guai"},"011_111":{"num":44,"name":"Gou"},"000_110":{"num":45,"name":"Cui"},"011_000":{"num":46,"name":"Sheng"},"010_110":{"num":47,"name":"Kun"},"011_010":{"num":48,"name":"Jing"},"101_110":{"num":49,"name":"Ge"},"011_101":{"num":50,"name":"Ding"},"100_100":{"num":51,"name":"Zhen"},"001_001":{"num":52,"name":"Gen"},"001_011":{"num":53,"name":"Jian"},"110_100":{"num":54,"name":"Gui Mei"},"101_100":{"num":55,"name":"Feng"},"001_101":{"num":56,"name":"Lü"},"011_011":{"num":57,"name":"Xun"},"110_110":{"num":58,"name":"Dui"},"010_011":{"num":59,"name":"Huan"},"110_010":{"num":60,"name":"Jie"},"110_011":{"num":61,"name":"Zhong Fu"},"001_100":{"num":62,"name":"Xiao Guo"},"101_010":{"num":63,"name":"Ji Ji"},"010_101":{"num":64,"name":"Wei Ji"}};
if (typeof module !== 'undefined') module.exports = { TRIGRAMS, HEXAGRAM_TABLE };
