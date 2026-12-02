// 石滩、掩埋层和挖掘碎屑共用矿物配色，灰色与土黄点缀，柔和米白占主体，降低亮度并保留暖色层次。
export const pebblePalette=[0xded2ba,0xcdc4b1,0xe5dac4,0xa79f8c,0x858580,0xc6a04f,0xb39766];
export function pebbleColorIndex(x,z){
 // 灰色与黄色点缀约占6%～12%，缓慢变化的区域概率产生自然疏密，避免平均撒彩点。
 const patch=.5+.5*Math.sin(x*.13+Math.sin(z*.11)*1.8)*Math.cos(z*.09-x*.035);
 const accent=.06+.06*patch,draw=Math.random();
 if(draw<accent)return Math.random()<.60?4:5;
 if(draw<accent+.025)return 6;
 return Math.floor(Math.random()*4);
}
export function pebbleColor(x,z){return pebblePalette[pebbleColorIndex(x,z)];}
