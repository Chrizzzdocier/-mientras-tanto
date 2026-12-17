const colors=['#f5d9b8','#dfebd3','#efcfc8','#e5daf0','#f6d68f','#c8e2d9'];
export function sectorGeometry(count){
 if(!Number.isInteger(count)||count<2||count>15)throw Error('Cantidad de sectores inválida');
 const size=360/count,stops=[];
 for(let i=0;i<count;i++)stops.push(`${colors[i%colors.length]} ${i*size}deg ${(i+1)*size}deg`);
 return {size,background:`conic-gradient(from ${-size/2}deg,${stops.join(',')})`};
}
