// Electron uses device-independent pixels here, including negative monitor origins.
function dockPosition(saved,displays,primary){
  const fits=a=>saved&&Number.isInteger(saved.x)&&Number.isInteger(saved.y)&&
    saved.x>=a.x&&saved.x+380<=a.x+a.width&&saved.y>=a.y&&saved.y+48<=a.y+a.height
  if(displays.some(d=>fits(d.workArea)))return {x:saved.x,y:saved.y}
  return {x:primary.x+Math.max(0,primary.width-396),y:primary.y+Math.min(16,Math.max(0,primary.height-48))}
}
module.exports={dockPosition}
