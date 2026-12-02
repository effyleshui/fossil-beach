// 与 Blender 构建程序使用同一地形函数，使化石准确贴合崖脚石滩。
export const rand=(a,b)=>a+Math.random()*(b-a);
const sig=v=>1/(1+Math.exp(-Math.max(-50,Math.min(50,v))));
export const shore=a=>35+1.7*Math.sin(a*5)+.8*Math.sin(a*11);
export function groundHeight(x,z){const y=-z,r=Math.hypot(x,y),a=Math.atan2(y,x);const shelf=5.5*sig((r-65)*1.4),cliff=22*sig((r-(84+1.3*Math.sin(a*9)))*.9);return .05+Math.max(0,r-shore(a))*.055+shelf+cliff+cliff/22*(2.3*Math.sin(a*21)+1.5*Math.sin(a*37))+(.3*Math.sin(x*.42)+.2*Math.sin(y*.8)+.13*Math.sin(x*1.1+y*.6))*sig((r-62)*.7);}
