import { leafletJavaScript, leafletStyleSheet } from './leafletAssets';

/** Local, pinned Leaflet document. Only visible OSM tiles use the network. */
export function mapDocument(): string {
  return `<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<meta name="referrer" content="strict-origin-when-cross-origin">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src https://tile.openstreetmap.org data:; connect-src https://tile.openstreetmap.org; base-uri 'none'; form-action 'none'">
<style>${leafletStyleSheet}
html,body,#map{width:100%;height:100%;margin:0;background:#f1f1ee}
.hubble-pin{width:22px;height:22px;border:3px solid white;border-radius:50%;box-shadow:0 2px 5px #555}
.leaflet-control-attribution{font-size:11px!important;color:#17181a;background:white!important}
#notice{position:absolute;top:76px;left:12px;right:12px;z-index:1000;background:white;color:#17181a;padding:8px;border-radius:8px;font:13px sans-serif;display:none}
</style></head><body><div id="map" aria-label="რუკა"></div><div id="notice" role="status"></div>
<script>${leafletJavaScript}</script><script>
(function(){
  var post=function(data){if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(JSON.stringify(data));};
  var notice=document.getElementById('notice');
  var map=L.map('map',{zoomAnimation:false,fadeAnimation:false,markerZoomAnimation:false,attributionControl:true});
  map.attributionControl.setPrefix(false);
  map.attributionControl.setPosition('topright');
  var layer=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
    maxZoom:19,keepBuffer:0,updateWhenIdle:true,updateWhenZooming:false,
    attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
  }).addTo(map);
  layer.on('tileerror',function(){notice.textContent='რუკა ვერ იტვირთება. შეამოწმეთ ინტერნეტი.';notice.style.display='block';});
  layer.on('tileload',function(){notice.style.display='none';});
  var pins=L.layerGroup().addTo(map),previousCenter='',previousPins='';
  function send(type,id,point){post({type:type,id:id,latitude:point.lat,longitude:point.lng});}
  window.hubbleMapUpdate=function(model){
    var center=JSON.stringify([model.center,model.zoom]);
    if(center!==previousCenter){map.setView([model.center.latitude,model.center.longitude],model.zoom,{animate:false});previousCenter=center;}
    var serialized=JSON.stringify(model.markers);
    if(serialized!==previousPins){pins.clearLayers();model.markers.forEach(function(pin){
      var dot=document.createElement('div');dot.className='hubble-pin';dot.style.backgroundColor=pin.color;
      var marker=L.marker([pin.latitude,pin.longitude],{draggable:pin.draggable,bubblingMouseEvents:false,
        icon:L.divIcon({html:dot,className:'',iconSize:[28,28],iconAnchor:[14,14]})}).addTo(pins);
      marker.on('click',function(e){send('marker',pin.id,e.latlng);});
      marker.on('dragend',function(){send('drag',pin.id,marker.getLatLng());});
    });previousPins=serialized;}
    map.invalidateSize(false);
  };
  window.hubbleMapCenter=function(region){map.setView([region.latitude,region.longitude],region.zoom,{animate:false});};
  map.on('click',function(e){send('press',undefined,e.latlng);});
  document.addEventListener('visibilitychange',function(){if(!document.hidden)map.invalidateSize(false);});
  post({type:'ready'});
})();</script></body></html>`;
}
