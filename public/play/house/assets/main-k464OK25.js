const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/AssetLoader-D5Vnzp7J.js","assets/AnimPanel-CE1qZ0xJ.js","assets/AnimPanel--fOR1Ju1.css"])))=>i.map(i=>d[i]);
import{A as e,An as t,At as n,Cn as r,D as i,Fn as a,J as o,K as s,Ln as c,Nt as l,O as u,P as d,Pn as f,Pt as p,S as m,St as h,T as g,U as _,V as v,W as y,X as b,Z as x,_ as S,_n as C,a as ee,b as te,c as w,cn as ne,d as re,dn as ie,dt as T,f as E,ft as ae,g as oe,gn as se,h as ce,i as le,j as ue,jt as de,kn as fe,l as D,ln as pe,m as O,n as me,o as he,p as ge,r as _e,t as ve,tt as ye,u as k,un as be,v as A,vn as xe,w as Se,xn as Ce,xt as j,y as M,yt as N,z as we}from"./AnimPanel-CE1qZ0xJ.js";var P=new class{constructor(){this.reset()}reset(){this.player={position:{x:0,z:0},moving:!1,inside:!1},this.styleId=oe.DEFAULT}},Te=new l(new a(0,1,0),0),Ee=new ne,De=new f,Oe=new a,ke=new a,F=N.DEG2RAD,I=e=>Math.atan2(Math.sin(e),Math.cos(e)),Ae=e=>e<.5?4*e*e*e:1-(-2*e+2)**3/2,je=class{constructor(){this.camera=new de(-1,1,1,-1,D.NEAR,D.FAR),this.target=new a,this.yaw=D.YAW_DEG*F,this.pitch=D.PITCH_DEG*F,this.offset=new a,this.right=new a,this.forward=new a,this.viewport={width:1,height:1},this.mode=`follow`,this.onModeChange=null,this.flight=null,this.behindYaw=0,this.saved=null,this.#t(),this.update()}get view(){return{dx:Math.sin(this.yaw),dz:Math.cos(this.yaw),slope:Math.tan(this.pitch)}}get busy(){return!!this.flight}#e(e){e!==this.mode&&(this.mode=e,this.onModeChange?.(e))}resumeFollow(){this.mode===`free`&&this.#e(`follow`)}#t(){let{yaw:e,pitch:t}=this;this.offset.set(Math.cos(t)*Math.sin(e),Math.sin(t),Math.cos(t)*Math.cos(e)).multiplyScalar(D.DISTANCE),this.right.set(Math.cos(e),0,-Math.sin(e)),this.forward.set(-Math.sin(e),0,-Math.cos(e))}setViewport(e,t){this.viewport.width=e,this.viewport.height=t;let n=Math.max(D.VIEW_HEIGHT,D.FIT_WIDTH/(e/t))/2,r=e/t*n;Object.assign(this.camera,{left:-r,right:r,top:n,bottom:-n}),this.camera.updateProjectionMatrix()}update(){this.camera.position.copy(this.target).add(this.offset),this.camera.lookAt(this.target),this.camera.updateMatrixWorld()}tick(e,t){let n=this.flight;if(n){n.t=Math.min(1,n.t+e/n.dur);let t=Ae(n.t);this.yaw=n.from.yaw+I(n.to.yaw-n.from.yaw)*t,this.pitch=N.lerp(n.from.pitch,n.to.pitch,t),this.camera.zoom=N.lerp(n.from.zoom,n.to.zoom,t),this.camera.near=N.lerp(n.from.near,n.to.near,t),this.target.set(N.lerp(n.from.x,n.to.x,t),0,N.lerp(n.from.z,n.to.z,t)),this.camera.updateProjectionMatrix(),n.t>=1&&(this.flight=null)}else if(this.mode===`behind`&&t){let n=t.position,r=t.heading+Math.PI+this.behindYaw,i=1-Math.exp(-D.FOLLOW_RATE*e);this.yaw+=I(r-this.yaw)*i,this.target.x+=(n.x-this.target.x)*i,this.target.z+=(n.z-this.target.z)*i}else if(this.mode===`follow`&&t){let n=t.position,r=1-Math.exp(-D.FOLLOW_TARGET_RATE*e);this.target.x+=(n.x-this.target.x)*r,this.target.z+=(n.z-this.target.z)*r}this.#t(),this.update()}#n(){return{yaw:this.yaw,pitch:this.pitch,zoom:this.camera.zoom,near:this.camera.near,x:this.target.x,z:this.target.z}}flyTo(e,t=D.FLY_SECONDS){let n=this.#n();this.flight={from:n,to:{...n,...e},t:0,dur:Math.max(t,.001)}}rotateBy(e,t=0){this.flight||(this.mode===`behind`&&(this.behindYaw=I(this.behindYaw+e)),this.yaw=I(this.yaw+e),this.pitch=N.clamp(this.pitch+t,D.PITCH_MIN_DEG*F,D.PITCH_MAX_DEG*F),this.#t(),this.update())}rotateStep(e){this.flight||(this.mode===`behind`&&(this.behindYaw=I(this.behindYaw+e*D.ROTATE_STEP_DEG*F)),this.flyTo({yaw:this.yaw+e*D.ROTATE_STEP_DEG*F},.35))}resetView(){if(this.mode===`behind`)return this.exitBehind();this.flyTo({yaw:D.YAW_DEG*F,pitch:D.PITCH_DEG*F})}enterBehind(e,{instant:t=!1}={}){if(this.mode===`behind`)return;this.saved=this.flight?{...this.flight.to}:this.#n(),this.flight=null,this.#e(`behind`),this.behindYaw=0;let n={yaw:e.heading+Math.PI,pitch:D.BEHIND_PITCH_DEG*F,zoom:D.BEHIND_ZOOM,near:D.DISTANCE-D.BEHIND_CLIP,x:e.position.x,z:e.position.z};t?(this.flyTo(n,.001),this.tick(1)):this.flyTo(n,D.FLY_SECONDS)}exitBehind(e=D.FLY_OUT_SECONDS,t=`follow`){if(this.mode!==`behind`)return;this.#e(t);let n=this.saved??{};this.flyTo({yaw:n.yaw??D.YAW_DEG*F,pitch:n.pitch??D.PITCH_DEG*F,zoom:n.zoom??1,near:D.NEAR,x:this.target.x,z:this.target.z},e),this.saved=null}toggleBehind(e){this.mode===`behind`?this.exitBehind():this.enterBehind(e)}screenToGround(e,t,n=new a){return De.set(e/this.viewport.width*2-1,-(t/this.viewport.height)*2+1),Ee.setFromCamera(De,this.camera),Ee.ray.intersectPlane(Te,n)}panByScreen(e,t,n,r){if(!this.flight){if(this.mode===`behind`)return this.exitBehind(D.FLY_OUT_SECONDS,`free`);this.#e(`free`),this.screenToGround(e,t,Oe)&&this.screenToGround(n,r,ke)&&(this.target.add(Oe.sub(ke)),this.#r(),this.update())}}panByAxes(e,t,n){if(this.flight)return;if(this.mode===`behind`)return this.exitBehind(D.FLY_OUT_SECONDS,`free`);this.#e(`free`);let r=D.PAN_KEY_SPEED*n/this.camera.zoom;this.target.addScaledVector(this.right,e*r).addScaledVector(this.forward,t*r),this.#r(),this.update()}zoomAt(e,t,n){if(this.flight)return;let r=this.mode===`behind`?null:this.screenToGround(t,n,Oe);this.camera.zoom=N.clamp(this.camera.zoom*e,D.ZOOM_MIN,D.ZOOM_MAX),this.camera.updateProjectionMatrix();let i=r&&this.screenToGround(t,n,ke);r&&i&&(this.target.add(r.clone().sub(i)),this.#r()),this.update()}centerOn(e){this.flight||(this.target.set(e.x,0,e.z),this.update())}#r(){let e=D.PAN_LIMIT;this.target.x=N.clamp(this.target.x,-e,e),this.target.z=N.clamp(this.target.z,-e,e),this.target.y=0}},Me=new a,Ne=class{constructor({canvas:e,rig:t,styleIds:n}){this.canvas=e,this.rig=t,this.styleIds=n,this.pointers=new Map,this.panning=!1,this.rotating=!1,this.pinchDist=0,this.pinchAngle=0,this.keys=new Set,this.disposers=[],this.#e(e,`pointerdown`,this.#n),this.#e(window,`pointermove`,this.#r),this.#e(window,`pointerup`,this.#i),this.#e(window,`pointercancel`,this.#i),this.#e(e,`wheel`,this.#a,{passive:!1}),this.#e(e,`contextmenu`,e=>e.preventDefault()),this.#e(window,`keydown`,this.#o),this.#e(window,`keyup`,e=>this.keys.delete(e.code)),this.#e(window,`blur`,()=>this.keys.clear()),this.#e(document,`gesturestart`,e=>e.preventDefault())}update(e){let t=0,n=0;(this.keys.has(`KeyA`)||this.keys.has(`ArrowLeft`))&&--t,(this.keys.has(`KeyD`)||this.keys.has(`ArrowRight`))&&(t+=1),(this.keys.has(`KeyW`)||this.keys.has(`ArrowUp`))&&(n+=1),(this.keys.has(`KeyS`)||this.keys.has(`ArrowDown`))&&--n,(t||n)&&this.rig.panByAxes(t,n,e);let r=0,i=0;if(this.keys.has(`KeyQ`)&&--r,this.keys.has(`KeyE`)&&(r+=1),this.keys.has(`KeyZ`)&&--i,this.keys.has(`KeyX`)&&(i+=1),r||i){let t=N.DEG2RAD;this.rig.rotateBy(r*D.ROTATE_KEY_DEG_PER_S*t*e,i*D.TILT_KEY_DEG_PER_S*t*e)}}#e(e,t,n,r){let i=n.bind(this);e.addEventListener(t,i,r),this.disposers.push(()=>e.removeEventListener(t,i,r))}#t(e){let t=this.canvas.getBoundingClientRect();return{x:e.clientX-t.left,y:e.clientY-t.top}}#n(e){let{x:t,y:n}=this.#t(e);this.pointers.set(e.pointerId,{x:t,y:n,startX:t,startY:n,button:e.button,touch:e.pointerType===`touch`});try{this.canvas.setPointerCapture?.(e.pointerId)}catch{}if(this.rotating=e.button===2||e.button===0&&(e.altKey||e.shiftKey),this.panning=e.button===1,this.pointers.size===2){let[e,t]=[...this.pointers.values()];this.pinchDist=Math.hypot(e.x-t.x,e.y-t.y),this.pinchAngle=Math.atan2(t.y-e.y,t.x-e.x),this.panning=!0,this.rotating=!1}}#r(e){let t=this.pointers.get(e.pointerId);if(!t)return;let{x:n,y:r}=this.#t(e);if(this.pointers.size===2){let[e,i]=[...this.pointers.values()],a={x:(e.x+i.x)/2,y:(e.y+i.y)/2};t.x=n,t.y=r;let[o,s]=[...this.pointers.values()],c={x:(o.x+s.x)/2,y:(o.y+s.y)/2},l=Math.hypot(o.x-s.x,o.y-s.y);this.pinchDist>0&&this.rig.zoomAt(l/this.pinchDist,c.x,c.y),this.pinchDist=l;let u=Math.atan2(s.y-o.y,s.x-o.x),d=Math.atan2(Math.sin(u-this.pinchAngle),Math.cos(u-this.pinchAngle));Math.abs(d)<.5&&this.rig.rotateBy(-d),this.pinchAngle=u,this.rig.panByScreen(a.x,a.y,c.x,c.y);return}if(this.rotating){let e=N.DEG2RAD;this.rig.rotateBy(-(n-t.x)*D.ROTATE_DRAG_DEG_PER_PX*e,(r-t.y)*D.TILT_DRAG_DEG_PER_PX*e),t.x=n,t.y=r;return}let i=t.touch?D.TAP_DRAG_THRESHOLD_PX:D.CLICK_DRAG_THRESHOLD_PX;!this.panning&&Math.hypot(n-t.startX,r-t.startY)>i&&(this.panning=!0),this.panning&&this.rig.panByScreen(t.x,t.y,n,r),t.x=n,t.y=r}#i(e){let t=this.pointers.get(e.pointerId);if(!t)return;let n=this.pointers.size>1;this.pointers.delete(e.pointerId),!this.panning&&!this.rotating&&!n&&t.button===0&&e.type===`pointerup`&&this.rig.screenToGround(t.x,t.y,Me)&&A.emit(M.INPUT_CLICK_GROUND,{x:Me.x,z:Me.z}),this.pointers.size===0&&(this.panning=!1,this.rotating=!1)}#a(e){e.preventDefault();let{x:t,y:n}=this.#t(e),r=e.deltaY<0?D.ZOOM_STEP:1/D.ZOOM_STEP;this.rig.zoomAt(r,t,n)}#o(e){if(e.target instanceof HTMLInputElement)return;this.keys.add(e.code);let t=this.rig.viewport.width/2,n=this.rig.viewport.height/2;if((e.code===`Equal`||e.code===`NumpadAdd`)&&this.rig.zoomAt(D.ZOOM_STEP,t,n),(e.code===`Minus`||e.code===`NumpadSubtract`)&&this.rig.zoomAt(1/D.ZOOM_STEP,t,n),e.code===`KeyF`&&A.emit(M.CAMERA_RECENTER),!e.repeat){let t=D.KEY_NUDGE_DEG*N.DEG2RAD;e.code===`KeyQ`&&this.rig.rotateBy(-t),e.code===`KeyE`&&this.rig.rotateBy(t),e.code===`KeyZ`&&this.rig.rotateBy(0,-t),e.code===`KeyX`&&this.rig.rotateBy(0,t)}e.code===`KeyC`&&!e.repeat&&A.emit(M.CAMERA_BEHIND_TOGGLE),e.code===`KeyR`&&!e.repeat&&A.emit(M.CAMERA_RESET_VIEW),e.code===`KeyH`&&A.emit(M.PLAYER_PART_TOGGLE,{part:`hair`}),e.code===`KeyN`&&A.emit(M.ANIM_PANEL_TOGGLE),e.code===`KeyO`&&A.emit(M.PLAYER_PART_TOGGLE,{part:`outfit`}),e.code===`KeyB`&&A.emit(M.PLAYER_PART_TOGGLE,{part:`beard`});let r=/^Digit([1-9])$/.exec(e.code);if(r){let e=this.styleIds[Number(r[1])-1];e&&A.emit(M.STYLE_REQUEST,{id:e})}}dispose(){this.disposers.forEach(e=>e())}},Pe=class{constructor(e){this.onChange=e,this.scale=w.START_SCALE,this.frames=0,this.elapsed=0,this.goodWindows=0,this.skipWindows=1}pixelRatio(e=window.devicePixelRatio||1){let t=Math.min(e,ce.MAX_PIXEL_RATIO);return Math.max(Math.min(w.MIN_DPR,t),t*this.scale)}update(e){if(!w.ENABLED||(this.frames++,this.elapsed+=e,this.elapsed<w.WINDOW_SEC))return;let t=this.frames/this.elapsed;if(this.frames=0,this.elapsed=0,this.skipWindows>0){this.skipWindows--;return}let n=this.pixelRatio();t<w.LOW_FPS?(this.goodWindows=0,this.scale=Math.max(w.MIN_SCALE,this.scale-w.STEP)):t>w.HIGH_FPS?++this.goodWindows>=w.UP_WINDOWS&&(this.goodWindows=0,this.scale=Math.min(1,this.scale+w.STEP)):this.goodWindows=0,this.pixelRatio()!==n&&(this.skipWindows=1,this.onChange())}reset(){this.goodWindows=0,this.skipWindows=1}};function Fe(e=3,n=.02,r=null){let i=r?.image.data??new Uint8Array(256);for(let t=0;t<256;t++){let r=t/255*e,a=Math.floor(r),o=r-a,s=Re(1-Math.max(n*e,1e-4),1,o),c=Math.min(a+s,e-1)/Math.max(e-1,1);i[t]=Math.round(Math.min(c,1)*255)}if(r)return r.needsUpdate=!0,r;let a=new _(i,256,1,pe,t);return a.magFilter=T,a.minFilter=T,a.needsUpdate=!0,a}function Ie(e=128,n=7){let r=ze(n),i=new Uint8Array(e*e),a=[{cells:4,amp:.5},{cells:8,amp:.28},{cells:16,amp:.14},{cells:32,amp:.08}],o=a.map(({cells:e})=>{let t=e*4,n=e;return{gx:t,gy:n,v:Float32Array.from({length:t*n},r)}});for(let t=0;t<e;t++)for(let n=0;n<e;n++){let r=0;a.forEach(({amp:i},a)=>{let{gx:s,gy:c,v:l}=o[a];r+=i*Le(l,s,c,n/e*s,t/e*c)}),i[t*e+n]=Math.round(Math.min(Math.max(r,0),1)*255)}let s=new _(i,e,e,pe,t);return s.wrapS=s.wrapT=be,s.magFilter=T,s.minFilter=ae,s.generateMipmaps=!0,s.needsUpdate=!0,s}function Le(e,t,n,r,i){let a=Math.floor(r),o=Math.floor(i),s=r-a,c=i-o,l=(r,i)=>e[(i%n+n)%n*t+(r%t+t)%t],u=s*s*(3-2*s),d=c*c*(3-2*c),f=l(a,o)+(l(a+1,o)-l(a,o))*u;return f+(l(a,o+1)+(l(a+1,o+1)-l(a,o+1))*u-f)*d}function Re(e,t,n){let r=Math.min(Math.max((n-e)/(t-e),0),1);return r*r*(3-2*r)}function ze(e){let t=e>>>0;return()=>{t=t+0x6d2b79f5>>>0;let e=t;return e=Math.imul(e^e>>>15,e|1),e^=e+Math.imul(e^e>>>7,e|61),((e^e>>>14)>>>0)/4294967296}}var Be=new d;function L(e,t=0xffffff){Be.set(t);let n=e.getAttribute(`position`).count,r=new Float32Array(n*3);for(let e=0;e<n;e++)r[e*3]=Be.r,r[e*3+1]=Be.g,r[e*3+2]=Be.b;return e.setAttribute(`color`,new o(r,3)),e}function Ve(e,t,n,r){return r.set((e-(n.TILES_X-1)/2)*n.TILE_SIZE,0,(t-(n.TILES_Z-1)/2)*n.TILE_SIZE),r}function He(e,t,n,r){return r.x=(e-n.ORIGIN_FT.x)*n.FT,r.z=(t-n.ORIGIN_FT.z)*n.FT,r}function R(e,t,n){return{x:e/n.FT+n.ORIGIN_FT.x,z:t/n.FT+n.ORIGIN_FT.z}}var z=new n,B=new d,V=new a,Ue=[{type:`tree`,x:-18,z:-36},{type:`tree`,x:-22,z:12},{type:`tree`,x:-18,z:58},{type:`tree`,x:76,z:-40},{type:`tree`,x:80,z:8},{type:`tree`,x:78,z:46},{type:`tree`,x:14,z:66},{type:`tree`,x:10,z:-48},{type:`rock`,x:-10,z:-14},{type:`rock`,x:70,z:-16},{type:`rock`,x:12,z:46},{type:`crate`,x:63,z:46},{type:`crate`,x:63,z:49}],We={tree:1.6,rock:1.6,crate:1.4},Ge=class{constructor({scene:e,styles:t,nav:n}){this.scene=e,this.styles=t,this.nav=n,this.rand=ze(S.SEED),this.disposables=[]}build(){this.#t(),this.#n()}#e(e){return this.disposables.push(e.geometry),this.scene.add(e),e}#t(){let{TILES_X:e,TILES_Z:t,TILE_SIZE:n,TILE_GAP:r,TILE_HEIGHT:i}=S,a=n-r,o=L(new g(a,i,a),0xffffff),s=this.#e(new ye(o,void 0,e*t));s.name=`ground`;let c=new d(0x9ccf6e),l=new d(8698716),u=0;for(let n=0;n<t;n++)for(let t=0;t<e;t++)Ve(t,n,S,V),z.position.set(V.x,-i/2,V.z),z.rotation.set(0,0,0),z.scale.setScalar(1),z.updateMatrix(),s.setMatrixAt(u,z.matrix),B.copy((t+n)%2?l:c).offsetHSL(0,0,(this.rand()-.5)*.04),s.setColorAt(u,B),u++;s.computeBoundingSphere(),this.styles.register(s,{outline:!1,ground:!0})}#n(){let e=[],t=[],n=[],[r,i]=S.TREE_SCALE,a=()=>r+this.rand()*(i-r);for(let r of Ue){this.nav.blockCircle(r.x,r.z,We[r.type]),He(r.x,r.z,k,V);let i=r.type===`tree`?a():r.type===`rock`?2+this.rand()*.6:1.4,o={x:V.x,z:V.z,scale:i,rot:this.rand()*Math.PI*2};({tree:e,rock:t,crate:n})[r.type].push(o)}let o=S.TILES_X*S.TILE_SIZE/2,c=S.TILES_Z*S.TILE_SIZE/2;for(let t=0;t<S.BORDER_TREE_COUNT;t++){let t=Math.floor(this.rand()*4),n=(this.rand()*2-1)*(t<2?o+3:c+3),r=S.BORDER_RING_MIN+this.rand()*(S.BORDER_RING_MAX-S.BORDER_RING_MIN),i=t===0||t===1?n:t===2?o+r:-o-r,s=t===0?c+r:t===1?-c-r:n;e.push({x:i,z:s,y:-S.TILE_HEIGHT,scale:a(),rot:this.rand()*Math.PI*2})}this.#r(`trunks`,L(new v(.07,.1,.5,7).translate(0,.25,0)),e,()=>B.set(8016435)),this.#r(`canopies`,L(new we(.38,.95,8).translate(0,.85,0)),e,()=>B.set(4168271).offsetHSL((this.rand()-.5)*.06,0,(this.rand()-.5)*.08)),this.#r(`rocks`,L(new s(.28,0).scale(1,.7,1).translate(0,.14,0)),t,()=>B.set(9277337).offsetHSL(0,0,(this.rand()-.5)*.1)),this.#r(`crates`,L(new g(.5,.5,.5).translate(0,.25,0)),n,()=>B.set(0xc08a4a))}#r(e,t,n,r){let i=this.#e(new ye(t,void 0,n.length));return i.name=e,n.forEach((e,t)=>{z.position.set(e.x,e.y??0,e.z),z.rotation.set(0,e.rot,0),z.scale.setScalar(e.scale),z.updateMatrix(),i.setMatrixAt(t,z.matrix),i.setColorAt(t,r())}),i.computeBoundingSphere(),this.styles.register(i,{outline:!0}),i}dispose(){this.disposables.forEach(e=>e.dispose())}},H={brick:0xa8553f,brickPainted:0xebe7de,siding:0xd8c8a6,paint:0xf0eee8,charcoal:3948098,navy:2243159,bathBrown:7228468,garageWall:0xcdc4b3,trim:0xf7f5f0,glass:3095367,garageDoor:0xe3ded4,closetDoor:0xf6f3ec,frontDoor:1842464,roof:4934216,lvp:0xc8baa3,lvpDark:8221030,tile:0xddd1ba,redWood:0x9a5638,concrete:0xaaa59c,sealed:0x9aa1a6,deck:0x9a6a3e,stairDark:2894634,cabinet:0xf1ece0,counterTop:2039842,stainless:0xa8acb0,appliance:0xf3f3f1,stone:0xe4ded3,firebox:1776413,post:0xf2efe8},U=H,W=9,G=8,Ke=[{name:`back-master`,axis:`x`,at:0,from:0,to:16,h:W,colors:[U.brick,U.paint],out:-1,windows:[[4,9,3,7,2,1]]},{name:`back-mbath`,axis:`x`,at:0,from:16,to:25,h:W,colors:[U.brick,U.bathBrown],out:-1,windows:[[20.5,22.5,5,7,1,1]]},{name:`back-living`,axis:`x`,at:0,from:25,to:42,h:W,colors:[U.brick,U.paint],out:-1,windows:[[28,36,2.2,7,5,3]]},{name:`back-dining`,axis:`x`,at:0,from:42,to:58,h:W,colors:[U.brickPainted,U.paint],out:-1,doors:[[48.5,53.5,{type:`french`,swing:-1,color:U.trim,glass:!0}]]},{name:`west-master`,axis:`z`,at:0,from:0,to:17.5,h:W,colors:[U.brick,U.paint],out:-1,windows:[[4,9,3,7,2,1]]},{name:`west-bed2`,axis:`z`,at:0,from:17.5,to:30,h:W,colors:[U.brick,U.paint],out:-1,windows:[[21,26,3,7,2,1]]},{name:`front-bed2`,axis:`x`,at:30,from:0,to:12,h:W,colors:[U.paint,U.brick],out:1,windows:[[4,9,3,7,2,1]]},{name:`front-bed3`,axis:`x`,at:30,from:12,to:25,h:W,colors:[U.paint,U.brick],out:1,windows:[[16,22,3,7,2,1]]},{name:`entry-west`,axis:`z`,at:25,from:25,to:30,h:W,colors:[U.paint,U.brick],out:1},{name:`entry-back`,axis:`x`,at:25,from:25,to:31,h:W,colors:[U.paint,U.brick],out:1,doors:[[26.6,29.6,{type:`single`,hinge:`a`,swing:-1,color:U.frontDoor}]],windows:[[25.8,26.5,.6,7,1,3],[29.7,30.4,.6,7,1,3]]},{name:`entry-east`,axis:`z`,at:31,from:25,to:30,h:W,colors:[U.brick,U.paint],out:-1},{name:`front-nook`,axis:`x`,at:30,from:31,to:37,h:W,colors:[U.paint,U.brick],out:1,windows:[[32.5,35.5,3,7,1,2]]},{name:`east-dining`,axis:`z`,at:58,from:0,to:18.5,h:W,colors:[U.paint,U.brick],out:1},{name:`east-kitchen`,axis:`z`,at:58,from:18.5,to:30,h:W,colors:[U.paint,U.brick],out:1,windows:[[21,26,4,7,2,1]]},{name:`garage-house`,axis:`x`,at:30,from:37,to:58,h:W,colors:[U.paint,U.garageWall],out:0,doors:[[38.5,41.5,{type:`single`,hinge:`a`,swing:1}]]},{name:`garage-west`,axis:`z`,at:37,from:30,to:52,h:W,colors:[U.brick,U.garageWall],out:-1},{name:`garage-east`,axis:`z`,at:58,from:30,to:52,h:W,colors:[U.garageWall,U.brick],out:1},{name:`garage-front`,axis:`x`,at:52,from:37,to:58,h:W,colors:[U.garageWall,U.brick],out:1,garageDoor:[39.5,55.5,0,7]},{name:`office-west`,axis:`z`,at:42,from:-16,to:0,h:G,colors:[U.siding,U.paint],out:-1,doors:[[-8.5,-5.5]],windows:[[-11.5,-8.5,.15,7,1,1]]},{name:`office-east`,axis:`z`,at:58,from:-16,to:0,h:G,colors:[U.paint,U.siding],out:1,windows:[[-15,-1,2.5,7,5,1]]},{name:`office-back`,axis:`x`,at:-16,from:42,to:58,h:G,colors:[U.siding,U.paint],out:0,doors:[[50,53]],windows:[[47,50,.15,7,1,1],[43,46.5,2.5,7,1,1],[53.5,57,2.5,7,1,1]]},{name:`porch-west`,axis:`z`,at:42,from:-28,to:-16,h:G,colors:[U.siding,U.siding],out:-1,holes:[[-27.5,-22.2,2.5,7.2],[-21.8,-16.5,2.5,7.2]]},{name:`porch-east`,axis:`z`,at:58,from:-28,to:-16,h:G,colors:[U.siding,U.siding],out:1,holes:[[-27.5,-22.2,2.5,7.2],[-21.8,-16.5,2.5,7.2]]},{name:`porch-back`,axis:`x`,at:-28,from:42,to:58,h:G,colors:[U.siding,U.siding],out:-1,doors:[[48.5,51.5,{type:`single`,hinge:`a`,swing:-1,color:U.trim,screen:!0}]],holes:[[42.5,48,2.5,7.2],[52,57.5,2.5,7.2]]},{name:`master-front`,axis:`x`,at:15,from:0,to:16,h:W,colors:[U.paint,U.paint],out:0,doors:[[12.8,15.8,{type:`single`,hinge:`b`,swing:-1}]],insets:[[.6,5.6,0,7,-1,U.closetDoor],[6.4,11.4,0,7,-1,U.closetDoor]]},{name:`master-bath-wall`,axis:`z`,at:16,from:0,to:7,h:W,colors:[U.navy,U.bathBrown],out:0,doors:[[1.5,4.5,{type:`single`,hinge:`a`,swing:1}]]},{name:`master-main-bath`,axis:`z`,at:16,from:7,to:15,h:W,colors:[U.navy,U.paint],out:0},{name:`bath-split`,axis:`x`,at:7,from:16,to:25,h:W,colors:[U.bathBrown,U.paint],out:0},{name:`hall-back`,axis:`x`,at:15,from:16,to:25,h:W,colors:[U.paint,U.paint],out:0,doors:[[16.6,19.6,{type:`single`,hinge:`a`,swing:-1}]]},{name:`living-west-mbath`,axis:`z`,at:25,from:0,to:7,h:W,colors:[U.bathBrown,U.charcoal],out:0},{name:`living-west-bath`,axis:`z`,at:25,from:7,to:15,h:W,colors:[U.paint,U.charcoal],out:0},{name:`closet-back`,axis:`x`,at:17.5,from:0,to:12,h:W,colors:[U.paint,U.paint],out:0},{name:`bed2-east`,axis:`z`,at:12,from:15,to:30,h:W,colors:[U.paint,U.paint],out:0,doors:[[18,21,{type:`single`,hinge:`b`,swing:-1}]]},{name:`hall-closets`,axis:`x`,at:18.5,from:16.5,to:25,h:W,colors:[U.paint,U.paint],out:0,insets:[[17,19.3,0,7,-1,U.closetDoor],[19.8,24.7,0,7,-1,U.closetDoor]]},{name:`alcove-side`,axis:`z`,at:16.5,from:18.5,to:21,h:W,colors:[U.paint,U.paint],out:0},{name:`closet-split`,axis:`z`,at:19.5,from:18.5,to:21,h:W,colors:[U.paint,U.paint],out:0},{name:`bed3-back`,axis:`x`,at:21,from:12,to:25,h:W,colors:[U.paint,U.paint],out:0,doors:[[12.8,15.8,{type:`single`,hinge:`a`,swing:1}]]},{name:`bed3-foyer`,axis:`z`,at:25,from:18.5,to:25,h:W,colors:[U.paint,U.paint],out:0},{name:`living-walkway`,axis:`x`,at:15,from:31,to:43,h:W,colors:[U.paint,U.paint],out:0,holes:[[33,40.5,3.5,8]]},{name:`stair-halfwall`,axis:`z`,at:31,from:18.5,to:25,h:3.3,colors:[U.paint,U.paint],out:0},{name:`stair-rail-side`,axis:`z`,at:34.5,from:18.5,to:29,h:3,t:.25,colors:[U.trim,U.trim],out:0},{name:`stair-rail-end`,axis:`x`,at:29,from:31,to:34.5,h:3,t:.25,colors:[U.trim,U.trim],out:0},{name:`fridge-pier`,axis:`z`,at:43.5,from:27.5,to:30,h:W,colors:[U.paint,U.paint],out:0}],qe=[[0,16,0,15,U.lvp,.15,`plank`],[0,12,15,17.5,U.lvp,.15,`plank`],[16,25,0,7,U.tile,.16,`tile`],[16,25,7,15,U.tile,.16,`tile`],[0,12,17.5,30,U.lvp,.15,`plank`],[12,25,21,30,U.redWood,.15,`strip`],[12,25,15,18.5,U.lvp,.15,`plank`],[12,16.5,18.5,21,U.lvp,.15,`plank`],[16.5,25,18.5,21,U.lvp,.15,`plank`],[25,31,15,25,U.lvp,.15,`plank`],[25,44,0,15,U.lvp,.15,`plank`],[31,44,15,18.5,U.lvp,.15,`plank`],[34.5,40,18.5,30,U.lvp,.15,`plank`],[31,34.5,29,30,U.lvp,.15,`plank`],[44,58,0,18.5,U.lvp,.15,`plank`],[40,58,18.5,30,U.lvp,.15,`plank`],[37,58,30,52,U.concrete,.12,`slab`],[42,58,-16,0,U.lvpDark,.15,`plank`],[42,58,-28,-16,U.sealed,.12],[36,42,-13,-5,U.deck,.6,`deck`],[25,31,25,30,U.concrete,.2],[38,57,52,90,U.concrete,.06,`slab`],[26,30,30,56,U.concrete,.06],[30,38,52,56,U.concrete,.06]],Je=[[52,55,-14.5,-11.5],[52,55,-9.5,-6.5],[52,55,-4.5,-1.5]],Ye={rect:[31,34.5,18.5,29],down:`+z`,drop:8.5,treads:12},Xe=[{box:[56,58,19,29,.15,3,U.cabinet],block:!0},{box:[55.9,58,19,29,3,3.15,U.counterTop]},{box:[56.8,58,19,29,4.6,8.2,U.cabinet],wall:`east-kitchen`},{box:[46.5,56,28,30,.15,3,U.cabinet],block:!0},{box:[46.5,56,27.9,30,3,3.15,U.counterTop]},{box:[46.5,56,28.8,30,4.6,8.2,U.cabinet],wall:`garage-house`},{box:[46.4,52,18.5,20,.15,3,U.cabinet],block:!0},{box:[46.4,52,18.3,20.2,3,3.15,U.counterTop]},{box:[43.5,45,21.6,24.5,.15,3,U.cabinet],block:!0},{box:[43.3,45.2,21.6,24.7,3,3.15,U.counterTop]},{obox:{cx:45.05,cz:20.15,len:2.6,wid:1.5,y0:.15,y1:3,angle:-45,color:U.cabinet},block:[43.5,46.5,18.5,21.6]},{obox:{cx:45.05,cz:20.15,len:2.8,wid:1.9,y0:3,y1:3.15,angle:-45,color:U.counterTop}},{box:[43.6,46.4,27.6,30,.15,6,U.stainless],block:!0,wall:`garage-house`},{box:[43.5,46.5,27.5,30,6.2,8.4,U.cabinet],wall:`garage-house`},{box:[41.3,43.4,27.7,30,.15,6,U.appliance],block:!0,wall:`garage-house`},{box:[56.3,58,3.5,10,.15,W,U.stone],block:!0,wall:`east-dining`},{box:[55.2,58,3.5,10,.15,1.1,U.stone],block:!0},{box:[56.22,56.3,5,8.5,1.4,3.8,U.firebox],wall:`east-dining`}],Ze=[{rect:[0,58,0,30],axis:`x`,eave:W,pitch:.5,overhang:1.5,ends:[!0,!0],gable:U.brick},{rect:[37,58,18,52],axis:`z`,eave:W,pitch:.5,overhang:1.5,ends:[!1,!0],gable:U.brick},{rect:[42,58,-28,4],axis:`z`,eave:G,pitch:.33,overhang:1,ends:[!0,!1],gable:U.siding}],Qe=[[0,25,0,30],[25,31,0,25],[31,58,0,30],[37,58,30,52],[42,58,-28,0]],$e=k.WALL_THICKNESS_FT,K=k.CUT_HEIGHT_FT,q=k.FT,J=e=>(e-k.ORIGIN_FT.x)*q,Y=e=>(e-k.ORIGIN_FT.z)*q;function X(e,t,n,r,i,a,o){let[s,c]=[Math.min(e,t),Math.max(e,t)],[l,u]=[Math.min(i,a),Math.max(i,a)],d=new g((c-s)*q,(r-n)*q,(u-l)*q);return d.translate(J((s+c)/2),(n+r)/2*q,Y((l+u)/2)),L(d,o)}function et({cx:e,cz:t,len:n,wid:r,y0:i,y1:a,angle:o,color:s}){let c=new g(n*q,(a-i)*q,r*q);return c.rotateY(-N.degToRad(o)),c.translate(J(e),(i+a)/2*q,Y(t)),L(c,s)}function tt(e,t,n,r,i,a,o,s,c){n<K&&s.push(X(e,t,n,Math.min(r,K),i,a,o)),r>K&&c.push(X(e,t,Math.max(n,K)-K,r-K,i,a,o))}var nt=new d,rt=new d;function it(e,t,n){return nt.set(e).lerp(rt.set(t),n).getHex()}function at(e,t){return t>=0?it(e,0xffffff,t):it(e,0,-t)}function ot(e,t=0){let n=Math.imul(e|0,374761393)^Math.imul(t|0,668265263);return n=Math.imul(n^n>>>13,0x4bf19f61),((n^n>>>16)>>>0)/0xffffffff}function st(e,t,n,r,i,a){let o=new p((t-e)*q,(r-n)*q);return o.rotateX(-Math.PI/2),o.translate(J((e+t)/2),i*q,Y((n+r)/2)),L(o,a)}function ct([e,t,n,r,i,a,o]){if(!o)return[X(e,t,-.4,a,n,r,i)];let s=[X(e,t,-.4,a-.01,n,r,o===`slab`?i:at(i,-.25))];if(o===`plank`||o===`strip`||o===`deck`){let c={plank:.6,strip:.21,deck:.46}[o],l=o===`deck`?.08:.05,u=o===`strip`?2.6:4.2,d=o===`deck`?.05:.08;for(let f=Math.floor(n/c);f*c<r;f++){let p=Math.max(n,f*c+l/2),m=Math.min(r,(f+1)*c-l/2);if(m-p<.02)continue;if(o===`deck`){s.push(st(e,t,p,m,a,at(i,(ot(f,7)-.5)*2*d)));continue}let h=ot(f)*u;for(let n=Math.floor((e-h)/u);h+n*u<t;n++){let r=Math.max(e,h+n*u+l/2),o=Math.min(t,h+(n+1)*u-l/2);o-r<.05||s.push(st(r,o,p,m,a,at(i,(ot(f,n)-.5)*2*d)))}}}else if(o===`tile`){let o=.07;for(let c=Math.floor(e);c<t;c++)for(let l=Math.floor(n);l<r;l++){let u=Math.max(e,c+o/2),d=Math.min(t,c+1-o/2),f=Math.max(n,l+o/2),p=Math.min(r,l+1-o/2);d-u<.05||p-f<.05||s.push(st(u,d,f,p,a,at(i,(ot(c,l)-.5)*.06)))}}else if(o===`slab`){let o=10.5,c=at(i,-.18);for(let i=Math.ceil(e/o)*o;i<t;i+=o)s.push(st(i-.05,i+.05,n,r,a,c));for(let i=Math.ceil(n/o)*o;i<r;i+=o)s.push(st(e,t,i-.05,i+.05,a,c))}return s}function lt(e,t,n){let[r,i,a,o]=e.rect,[s,c,l]=e.axis===`x`?[n,a,o]:[t,r,i];return e.eave+(l-c)/2*e.pitch-Math.abs(s-(c+l)/2)*e.pitch}function ut(e,[t,n,r,a],s,c){let l=[[t,r],[n,r],[n,a],[t,a]].map(([t,n])=>[J(t),(lt(e,t,n)+s)*q,Y(n)]),u=[l[0],l[1],l[2],l[0],l[2],l[3]];for(let e=0;e<u.length;e+=3){let[t,n,r]=[u[e],u[e+1],u[e+2]];(n[2]-t[2])*(r[0]-t[0])-(n[0]-t[0])*(r[2]-t[2])<0&&([u[e+1],u[e+2]]=[r,n])}let d=new i;return d.setAttribute(`position`,new o(u.flat(),3)),d.computeVertexNormals(),L(d,c)}function dt(){let e=Ze[2];return Je.flatMap(([t,n,r,i])=>[ut(e,[t-.25,n+.25,r-.25,i+.25],.12,H.trim),ut(e,[t,n,r,i],.2,H.glass)])}var ft=class{constructor({scene:e,styles:t,nav:n}){this.scene=e,this.styles=t,this.nav=n,this.root=new b,this.root.name=`house`,this.walls=[],this.disposables=[],this.inside=null}build(){let e=[],t=new Map;for(let n of Xe){if(n.obox){e.push(et(n.obox));continue}let[r,i,a,o,s,c,l]=n.box;n.wall?(t.has(n.wall)||t.set(n.wall,[]),tt(r,i,s,c,a,o,l,e,t.get(n.wall))):e.push(X(r,i,s,c,a,o,l))}this.#t(e);for(let n of Ke)this.#n(n,e,t.get(n.name)??[]);this.#e(`house-walls-lower`,e,{outline:!0}),this.#e(`house-floors`,qe.flatMap(e=>ct(e)),{outline:!1,ground:!0}),this.roof=this.#e(`house-roof`,[...Ze.map(e=>gt(e)),...dt()],{outline:!0});for(let e of Ke)this.nav.blockWall(e,(e.t??$e)/2);for(let e of Xe)Array.isArray(e.block)?this.nav.blockRect(...e.block):e.block&&e.box&&this.nav.blockRect(e.box[0],e.box[1],e.box[2],e.box[3]);this.nav.blockRect(...Ye.rect),this.scene.add(this.root)}#e(e,t,n,r=this.root){let i=ee(t);t.forEach(e=>e.dispose());let a=new j(i);return a.name=e,r.add(a),this.disposables.push(i),this.styles.register(a,n),a}#t(e){let[t,n,r,i]=Ye.rect,a=Ye.treads,o=(i-r)/a;for(let i=0;i<a;i++){let s=r+i*o,c=it(H.lvp,H.stairDark,Math.min(1,(i+1)/(a*.8)));e.push(X(t,n,-.4,.14-i*.01,s,s+o,c)),e.push(X(t,n,-.4,.145-i*.01,s,s+.08,it(H.trim,H.stairDark,i/a)))}}#n(e,t,n){let r=[...n],{axis:i,at:a,h:o,out:s}=e,c=e.t??$e,[l,u]=e.colors,d=Math.min(e.from,e.to)-c/2,f=Math.max(e.from,e.to)+c/2,p=(e,n,o,s,c,l,u)=>{if(n<=e||s<=o)return;let[d,f,p,m]=i===`x`?[e,n,a+c,a+l]:[a+c,a+l,e,n];tt(d,f,o,s,p,m,u,t,r)},m=(e,t,n,r)=>{p(e,t,n,r,-c/2,0,l),p(e,t,n,r,0,c/2,u)},h=[...(e.doors??[]).map(([e,t])=>({a:e,b:t,y0:0,y1:7})),...(e.windows??[]).map(([e,t,n,r])=>({a:e,b:t,y0:n,y1:r})),...(e.holes??[]).map(([e,t,n,r])=>({a:e,b:t,y0:n,y1:r}))].sort((e,t)=>e.a-t.a),g=d;for(let e of h)m(g,e.a,0,o),m(e.a,e.b,0,e.y0),m(e.a,e.b,e.y1,o),g=e.b;m(g,f,0,o);let _=H.trim,v=-c/2-.06,y=c/2+.06;for(let[t,n,r,i,a=1,o=1]of e.windows??[]){p(t,n,r,i,-.04,.04,H.glass),p(t-.2,n+.2,r-.2,r,v,y,_),p(t-.2,n+.2,i,i+.2,v,y,_),p(t-.2,t,r,i,v,y,_),p(n,n+.2,r,i,v,y,_);for(let e=1;e<a;e++){let o=t+e*(n-t)/a;p(o-.06,o+.06,r,i,-.09,.09,_)}for(let e=1;e<o;e++){let a=r+e*(i-r)/o;p(t,n,a-.06,a+.06,-.09,.09,_)}}for(let[t,n,r,i]of e.holes??[])p(t-.15,n+.15,r-.12,r+.04,v-.1,y+.1,_),i<o&&p(t-.15,n+.15,i,i+.15,v,y,_);if(o>7)for(let[t,n]of e.doors??[])p(t-.2,t,0,7.2,v,y,_),p(n,n+.2,0,7.2,v,y,_),p(t-.2,n+.2,7,7.2,v,y,_);for(let[t,n,r]of e.doors??[]){if(!r)continue;let e=Math.min(6.95,o),i=r.type===`french`?[[t,(n-t)/2],[n,(n-t)/2]]:[[r.hinge===`b`?n:t,n-t]];for(let[a,o]of i){let i=a===t?t+.04:n-.19,s=o-.12,l=(e,t)=>{let n=r.swing*(c/2+e),i=r.swing*(c/2+t);return[Math.min(n,i),Math.max(n,i)]};p(i,i+.15,.18,e,...l(0,s),r.color??H.closetDoor),(r.glass||r.screen)&&p(i-.02,i+.17,1.2,e-.5,...l(.3,s-.3),r.screen?H.sealed:H.glass)}}for(let[t,n,r,i,a,o]of e.insets??[]){let[e,s]=a<0?[-c/2-.05,-c/2]:[c/2,c/2+.05];p(t,n,Math.max(r,.15),i,e,s,o);let[l,u]=a<0?[-c/2-.08,-c/2]:[c/2,c/2+.08];p(t-.15,n+.15,i,i+.15,l,u,_)}if(s&&e.garageDoor){let t=e=>s*(c/2+e),[n,r,i,a]=e.garageDoor,o=(e,n)=>[Math.min(t(e),t(n)),Math.max(t(e),t(n))];p(n-.3,r+.3,i,a+.3,...o(0,.08),_),p(n,r,i,a,...o(0,.12),H.garageDoor);for(let e=i+1.4;e<a-.2;e+=1.4)p(n,r,e-.06,e+.06,...o(0,.16),H.concrete)}let x=new b;x.position.y=K*q,this.root.add(x);let S=this.#e(`wall:${e.name}`,r,{outline:!0},x);this.walls.push({wall:e,mesh:S,k:1})}update(e,t,n=mt){let r=R(t.x,t.z,k),i=Qe.some(e=>pt(e,r.x,r.z)),a=i||ht(r,n);a!==this.inside&&(this.inside=a,this.roof.visible=!a,P.player.inside=i,A.emit(M.PLAYER_INSIDE_CHANGED,{inside:i,cutaway:a}));for(let t of this.walls){let i=t.wall.axis===`x`?n.dz:n.dx,o=t.wall.axis===`x`?t.wall.at-r.z:t.wall.at-r.x,s=Math.abs(i)>.2&&o*Math.sign(i)>=-.3,c=a&&s?0:1;t.k=Math.abs(t.k-c)<.002?c:N.damp(t.k,c,k.CUT_SPEED,e),t.mesh.scale.y=Math.max(t.k,.001),t.mesh.visible=t.k>.01}}dispose(){this.disposables.forEach(e=>e.dispose())}};function pt([e,t,n,r],i,a){return i>=e&&i<=t&&a>=n&&a<=r}var mt={dx:Math.SQRT1_2,dz:Math.SQRT1_2,slope:.5};function ht(e,t){for(let n=1;n<=34;n++){let r=e.x+n*t.dx,i=e.z+n*t.dz;if(3+n*t.slope>16.5)return!1;if(Qe.some(e=>pt(e,r,i)))return!0}return!1}function gt({rect:e,axis:t,eave:n,pitch:r,overhang:a,ends:s,gable:c}){let[l,u,d,f]=e,[p,m,h,g]=t===`x`?[l,u,d,f]:[d,f,l,u],_=(g-h)/2,v=(h+g)/2,y=n+_*r,b=n-a*r,x=p-(s[0]?a:0),S=m+(s[1]?a:0),C=(e,n,r)=>t===`x`?[J(e),n*q,Y(r)]:[J(r),n*q,Y(e)],te=[],w=(e,t,n,r)=>te.push(e,t,n,e,n,r);w(C(x,b,h-a),C(S,b,h-a),C(S,y,v),C(x,y,v)),w(C(S,b,g+a),C(x,b,g+a),C(x,y,v),C(S,y,v));let ne=[];[[p,s[0]],[m,s[1]]].forEach(([e,t])=>{t&&ne.push(C(e,n,h),C(e,n,g),C(e,y,v))});let re=C((p+m)/2,n,v),ie=e=>{for(let t=0;t<e.length;t+=3){let[n,r,i]=[e[t],e[t+1],e[t+2]],a=[r[0]-n[0],r[1]-n[1],r[2]-n[2]],o=[i[0]-n[0],i[1]-n[1],i[2]-n[2]],s=[a[1]*o[2]-a[2]*o[1],a[2]*o[0]-a[0]*o[2],a[0]*o[1]-a[1]*o[0]],c=[0,1,2].map(e=>(n[e]+r[e]+i[e])/3-re[e]);s[0]*c[0]+s[1]*c[1]+s[2]*c[2]<0&&([e[t+1],e[t+2]]=[i,r])}return e},T=(e,t)=>{let n=new i;return n.setAttribute(`position`,new o(ie(e).flat(),3)),n.computeVertexNormals(),L(n,t)},E=[T(te,H.roof)];ne.length&&E.push(T(ne,c));let ae=ee(E);return E.forEach(e=>e.dispose()),ae}var _t=[[1,0,1],[-1,0,1],[0,1,1],[0,-1,1],[1,1,Math.SQRT2],[1,-1,Math.SQRT2],[-1,1,Math.SQRT2],[-1,-1,Math.SQRT2]],vt=class{constructor({minX:e,minZ:t,maxX:n,maxZ:r}){this.cell=E.CELL_FT,this.minX=e,this.minZ=t,this.w=Math.ceil((n-e)/this.cell),this.h=Math.ceil((r-t)/this.cell);let i=this.w*this.h;this.blocked=new Uint8Array(i),this.g=new Float32Array(i),this.from=new Int32Array(i),this.stamp=new Uint32Array(i),this.closed=new Uint32Array(i),this.gen=0}#e(e,t){return[Math.floor((e-this.minX)/this.cell),Math.floor((t-this.minZ)/this.cell)]}#t(e,t){return[this.minX+(e+.5)*this.cell,this.minZ+(t+.5)*this.cell]}#n(e,t,n,r,i){let[a,o]=this.#e(e,n),[s,c]=this.#e(t,r);for(let e=Math.max(0,o);e<=Math.min(this.h-1,c);e++)for(let t=Math.max(0,a);t<=Math.min(this.w-1,s);t++)i(t,e,...this.#t(t,e))}blockWall({axis:e,at:t,from:n,to:r,doors:i=[]},a){let o=E.AGENT_RADIUS_FT+a,s=Math.min(n,r)-o,c=Math.max(n,r)+o,l=e=>i.some(([t,n])=>e>t+E.AGENT_RADIUS_FT&&e<n-E.AGENT_RADIUS_FT),u=(n,r,i,a)=>{let u=e===`x`?i:a;Math.abs((e===`x`?a:i)-t)<=o&&u>=s&&u<=c&&!l(u)&&(this.blocked[r*this.w+n]=1)};e===`x`?this.#n(s,c,t-o,t+o,u):this.#n(t-o,t+o,s,c,u)}blockRect(e,t,n,r){let i=E.AGENT_RADIUS_FT;this.#n(e-i,t+i,n-i,r+i,(a,o,s,c)=>{s>=e-i&&s<=t+i&&c>=n-i&&c<=r+i&&(this.blocked[o*this.w+a]=1)})}blockCircle(e,t,n){let r=n+E.AGENT_RADIUS_FT;this.#n(e-r,e+r,t-r,t+r,(n,i,a,o)=>{Math.hypot(a-e,o-t)<=r&&(this.blocked[i*this.w+n]=1)})}isFree(e,t){let[n,r]=this.#e(e,t);return this.#r(n,r)}#r(e,t){return e>=0&&t>=0&&e<this.w&&t<this.h&&!this.blocked[t*this.w+e]}nearestFree(e,t){let[n,r]=this.#e(e,t);if(this.#r(n,r))return{x:e,z:t};let i=null,a=1/0,o=E.SNAP_RADIUS_CELLS;for(let s=-o;s<=o;s++)for(let c=-o;c<=o;c++){if(!this.#r(n+c,r+s))continue;let[l,u]=this.#t(n+c,r+s),d=Math.hypot(l-e,u-t);d<a&&d<=o*this.cell&&(a=d,i={x:l,z:u})}return i}clearLine(e,t){let n=Math.hypot(t.x-e.x,t.z-e.z),r=Math.ceil(n/(this.cell*.25));for(let n=1;n<r;n++){let i=n/r;if(!this.isFree(e.x+(t.x-e.x)*i,e.z+(t.z-e.z)*i))return!1}return!0}findPath(e,t){let n=this.nearestFree(e.x,e.z)??e,[r,i]=this.#e(n.x,n.z),[a,o]=this.#e(t.x,t.z);if(!this.#r(a,o))return null;if(r===a&&i===o)return[{x:t.x,z:t.z}];let s=++this.gen,{w:c,g:l,from:u,stamp:d,closed:f}=this,p=(e,t)=>{let n=Math.abs(e-a),r=Math.abs(t-o);return n+r+(Math.SQRT2-2)*Math.min(n,r)},m=new yt,h=i*c+r,g=o*c+a;l[h]=0,d[h]=s,u[h]=-1,m.push(h,p(r,i));let _=!1;for(;m.size;){let e=m.pop();if(f[e]===s)continue;if(f[e]=s,e===g){_=!0;break}let t=e%c,n=(e-t)/c;for(let[r,i,a]of _t){let o=t+r,h=n+i;if(!this.#r(o,h)||r&&i&&(!this.#r(t+r,n)||!this.#r(t,n+i)))continue;let g=h*c+o;if(f[g]===s)continue;let _=l[e]+a;(d[g]!==s||_<l[g])&&(d[g]=s,l[g]=_,u[g]=e,m.push(g,_+p(o,h)))}}if(!_)return null;let v=[];for(let e=g;e!==-1;e=u[e]){let t=e%c,[n,r]=this.#t(t,(e-t)/c);v.push({x:n,z:r})}return v.reverse(),v[v.length-1]={x:t.x,z:t.z},this.#i({x:e.x,z:e.z},v)}#i(e,t){let n=[],r=e,i=0;for(;i<t.length;){let e=t.length-1;for(;e>i&&!this.clearLine(r,t[e]);)e--;n.push(t[e]),r=t[e],i=e+1}return n}},yt=class{constructor(){this.ids=[],this.keys=[]}get size(){return this.ids.length}push(e,t){let{ids:n,keys:r}=this,i=n.length;for(n.push(e),r.push(t);i>0;){let e=i-1>>1;if(r[e]<=t)break;n[i]=n[e],r[i]=r[e],i=e}n[i]=e,r[i]=t}pop(){let{ids:e,keys:t}=this,n=e[0],r=e.pop(),i=t.pop();if(e.length){let n=0,a=e.length;for(;;){let r=2*n+1;if(r>=a||(r+1<a&&t[r+1]<t[r]&&r++,t[r]>=i))break;e[n]=e[r],t[n]=t[r],n=r}e[n]=r,t[n]=i}return n}},Z=new a,bt=1/12,xt=class{constructor({scene:e,styles:t,nav:n,loadAssets:r=null,onModelReady:i=null}){this.scene=e,this.nav=n,this.styles=t,this.onModelReady=i,this.root=new b,this.root.name=`player`,this.body=new b,this.root.add(this.body),this.path=[],this.phase=0,this.heading=Math.PI/4,this.poseClock=0,this.poseTime=0,this.disposables=[],this.mixer=null,this.pose=null,this.preview={mode:`auto`,paused:!1,scrub:0,playback:1,cycleSecs:3},r?(A.emit(M.PLAYER_MODEL,{status:`loading`}),this.#r(r).then(()=>A.emit(M.PLAYER_MODEL,{status:`ready`}),e=>{console.warn(`[Player] character model failed to load; using the primitive fallback.`,e),A.emit(M.PLAYER_MODEL,{status:`fallback`,detail:e?.message??String(e)}),this.#n()})):this.#n(),this.#i(),this.#a(),He(O.START_FT.x,O.START_FT.z,k,this.root.position),this.heading=Math.PI/4,this.#s(),e.add(this.root),A.on(M.INPUT_CLICK_GROUND,({x:e,z:t})=>this.moveToWorld(e,t)),A.on(M.PLAYER_PART_TOGGLE,({part:e})=>this.togglePart(e))}#e(e,t,n,{x:r=0,y:i=0,z:a=0,sx:o=1,sy:s=1,sz:c=1}={}){let l=new j(L(e,t));return l.position.set(r,i,a),l.scale.set(o,s,c),n.add(l),this.disposables.push(e),this.styles.register(l,{outline:!0}),l}#t(e,t,n,r=0){let i=new b;return i.position.set(t,n,r),e.add(i),i}#n(){let t=O.COLORS,n=this.body;this.#e(new e(.17,.26,6,12),t.shirt,n,{y:.78,sz:.75}),this.#e(new r(.16,16,12),t.skin,n,{y:1.18}),this.#e(new r(.165,16,12),t.hair,n,{y:1.235,z:-.035,sx:1.04,sy:.82,sz:1.04});let i=()=>new e(.055,.3,4,8).translate(0,-.17,0),a=()=>new e(.07,.32,4,8).translate(0,-.2,0);this.armL=this.#t(n,.235,.98),this.armR=this.#t(n,-.235,.98),this.legL=this.#t(n,.09,.5),this.legR=this.#t(n,-.09,.5),this.#e(i(),t.skin,this.armL),this.#e(i(),t.skin,this.armR),this.#e(a(),t.pants,this.legL),this.#e(a(),t.pants,this.legR)}async#r(e){let t=O.MODEL,n=await e(),r=t.URL,i=await n.loadModel(`/play/house/${r}`),a=i.scene,o=t.HEIGHT_M??new Se().setFromObject(a).getSize(Z).y;this.modelScale=t.HEIGHT_TILES*S.TILE_SIZE/o,a.scale.setScalar(this.modelScale);let s=[];a.traverse(e=>e.isMesh&&s.push(e)),s.forEach(e=>{let t=e.material.map??null;e.material.dispose(),this.styles.register(e,{outline:!0,map:t}),this.disposables.push(e.geometry),t&&this.disposables.push(t)}),this.body.add(a),this.model=a,this.outfits=new _e(a),this.outfits.setOutfit(t.OUTFIT);let c=e=>{let n=i.animations.find(t=>t.name===e);if(!n)throw Error(`clip "${e}" missing from ${t.URL}`);return n};this.mixer=new m(a),this.idleAction=this.mixer.clipAction(c(t.IDLE_CLIP)).play(),this.walkAction=this.mixer.clipAction(c(t.WALK_CLIP)).play(),this.walkAction.setEffectiveWeight(0),this.#o(),this.pose=new le(a,c(t.WALK_CLIP)),this.onModelReady?.()}#i(){let e=new Uint8Array(4096);for(let t=0;t<64;t++)for(let n=0;n<64;n++){let r=Math.hypot(n-32+.5,t-32+.5)/32;e[t*64+n]=Math.round(255*N.clamp(1-N.smoothstep(r,.35,1),0,1))}let t=new _(e,64,64,pe);t.magFilter=t.minFilter=T,t.needsUpdate=!0;let n=new ue(.34,24).rotateX(-Math.PI/2),r=new h({color:1774896,alphaMap:t,transparent:!0,opacity:.4,depthWrite:!1});this.shadow=new j(n,r),this.shadow.position.y=.005,this.shadow.renderOrder=1,this.root.add(this.shadow),this.disposables.push(n,r,t)}#a(){let e=new ie(.28,.38,32).rotateX(-Math.PI/2);this.markerMat=new h({color:0xffffff,transparent:!0,opacity:.85,depthWrite:!1}),this.marker=new j(e,this.markerMat),this.marker.position.y=.01,this.marker.visible=!1,this.marker.renderOrder=1,this.scene.add(this.marker),this.disposables.push(e,this.markerMat)}togglePart(e){if(!this.model)return;if(e===`outfit`)return void this.outfits?.cycle();let t=e[0].toUpperCase()+e.slice(1)+`_`;this.model.traverse(e=>{e.isSkinnedMesh&&e.name.startsWith(t)&&!e.name.endsWith(`:outline`)&&(e.visible=!e.visible)})}#o(){let e=O.MODEL;this.walkAction.timeScale=O.SPEED*S.TILE_SIZE/(e.WALK_CLIP_MPS*this.modelScale)}setMoveSpeed(e){O.SPEED=e,this.walkAction&&this.#o()}get position(){return this.root.position}moveToWorld(e,t){let n=R(e,t,k),r=this.nav.nearestFree(n.x,n.z),i=R(this.root.position.x,this.root.position.z,k),o=r&&this.nav.findPath(i,r),s=r??n;He(s.x,s.z,k,this.marker.position),this.marker.position.y=.04,this.marker.visible=!0,this.markerFlash=0,o?(this.markerMat.color.set(0xffffff),this.path=o.map(e=>He(e.x,e.z,k,new a)),this.path.length&&this.path[this.path.length-1].distanceTo(this.root.position)<.05&&(this.path=[],this.marker.visible=!1),P.player.moving=this.path.length>0,A.emit(M.PLAYER_PATH,{path:this.path.map(e=>({x:e.x,z:e.z}))})):(this.markerMat.color.set(0xff4d4d),this.markerFlash=.6)}#s(){P.player.position.x=this.root.position.x,P.player.position.z=this.root.position.z}update(e,t,n){this.#c(e),this.#l(e,t,n),this.marker.scale.setScalar(1+Math.sin(t*6)*.06),this.markerFlash>0&&(this.markerFlash-=e,this.markerFlash<=0&&(this.marker.visible=!1))}#c(e){let t=this.root.position,n=O.SPEED*S.TILE_SIZE*e;for(;n>0&&this.path.length;){let e=this.path[0];Z.subVectors(e,t).setY(0);let r=Z.length();r>1e-4&&(this.targetHeading=Math.atan2(Z.x,Z.z)),r<=n?(t.copy(e),n-=r,this.path.shift(),this.phase+=r):(t.addScaledVector(Z,n/r),this.phase+=n,n=0)}this.#s();let r=P.player.moving;if(P.player.moving=this.path.length>0,r&&!P.player.moving&&(this.marker.visible=!1,A.emit(M.PLAYER_ARRIVED,{position:{...P.player.position}})),this.targetHeading!==void 0){let t=this.targetHeading-this.heading;t=Math.atan2(Math.sin(t),Math.cos(t)),this.heading+=t*Math.min(1,O.TURN_SPEED*e)}this.root.rotation.y=this.heading}#l(e,t,n){if(this.poseClock+=e,n&&this.poseClock<bt)return;let r=n?this.poseClock:e;this.poseClock=n?this.poseClock%bt:0,this.poseTime+=r;let i=P.player.moving,a=this.preview,o=a.mode===`cycle`&&Math.floor(this.poseTime/a.cycleSecs)%2==0,s=a.mode===`walk`||o?1:a.mode===`idle`||a.mode===`cycle`?0:+!!i;if(this.mixer){if(this.walkBlend=N.damp(this.walkBlend??0,s,O.MODEL.BLEND_RATE,r),this.walkAction.setEffectiveWeight(this.walkBlend),this.idleAction.setEffectiveWeight(1-this.walkBlend),a.paused){for(let e of[this.idleAction,this.walkAction])e.time=a.scrub*e.getClip().duration;this.mixer.update(0)}else this.mixer.update(r*a.playback),a.scrub=(this.walkBlend>.5?this.walkAction:this.idleAction).time/(this.walkBlend>.5?this.walkAction:this.idleAction).getClip().duration;this.pose?.apply(this.walkBlend);return}if(!this.legL)return;this.walkBlend=N.damp(this.walkBlend??0,s,10,r);let c=this.phase/(O.SPEED*S.TILE_SIZE)*O.WALK_CYCLE_HZ*Math.PI*2,l=Math.sin(c)*O.LIMB_SWING_RAD*this.walkBlend;this.legL.rotation.x=l,this.legR.rotation.x=-l,this.armL.rotation.x=-l*.8,this.armR.rotation.x=l*.8;let u=Math.sin(this.poseTime*2)*.008*(1-this.walkBlend);this.body.position.y=Math.abs(Math.cos(c))*O.BOB_HEIGHT*this.walkBlend+u}dispose(){this.mixer?.stopAllAction(),this.disposables.forEach(e=>e.dispose())}},Q={uTime:{value:0},uResolution:{value:new f(1,1)},uPixelRatio:{value:1},uLightDir:{value:new a(...ce.LIGHT_DIR).normalize()},uScreenOrigin:{value:new f},uZoom:{value:1}},St=new a,Ct=class{constructor(e){this.renderer=e,this.material=null,this.target=null,this.cssWidth=1,this.cssHeight=1,this.screenDpr=1,this.postDpr=1;let t=new i;t.setAttribute(`position`,new o([-1,-1,0,3,-1,0,-1,3,0],3)),t.setAttribute(`uv`,new o([0,0,2,0,0,2],2)),this.quad=new j(t),this.quad.frustumCulled=!1,this.quadScene=new C,this.quadScene.add(this.quad),this.quadCamera=new u}setMaterial(e){this.material=e,e?(this.quad.material=e,this.#e()):this.target&&=(this.target.dispose(),null)}setSize(e,t,n){this.cssWidth=e,this.cssHeight=t,this.screenDpr=Math.min(n,ce.MAX_PIXEL_RATIO),this.postDpr=Math.min(this.screenDpr,ce.POST_PIXEL_RATIO),this.renderer.setPixelRatio(this.screenDpr),this.renderer.setSize(e,t,!1),this.target?.setSize(Math.round(e*this.postDpr),Math.round(t*this.postDpr))}compile(e){this.quad.material=e,this.renderer.compile(this.quadScene,this.quadCamera),this.material&&(this.quad.material=this.material)}render(e,t){let n=this.renderer,r=!!this.material,i=r?this.postDpr:this.screenDpr,a=Math.round(this.cssWidth*i),o=Math.round(this.cssHeight*i);if(Q.uResolution.value.set(a,o),Q.uPixelRatio.value=i,Q.uZoom.value=t.zoom,St.set(0,0,0).project(t),Q.uScreenOrigin.value.set((St.x*.5+.5)*a,(St.y*.5+.5)*o),!r){n.setRenderTarget(null),n.render(e,t);return}n.setRenderTarget(this.target),n.render(e,t);let s=this.material.uniforms;s.tDiffuse.value=this.target.texture,s.tDepth&&(s.tDepth.value=this.target.depthTexture,s.uNear.value=t.near,s.uFar.value=t.far),n.setRenderTarget(null),n.render(this.quadScene,this.quadCamera)}#e(){this.target||(this.target=new c(Math.max(1,Math.round(this.cssWidth*this.postDpr)),Math.max(1,Math.round(this.cssHeight*this.postDpr)),{type:this.#t(),samples:ce.MSAA_SAMPLES,depthBuffer:!0}),this.target.depthTexture=new y(this.target.width,this.target.height))}#t(){let e=this.renderer.extensions;return e.has(`EXT_color_buffer_half_float`)||e.has(`EXT_color_buffer_float`)?x:t}dispose(){this.target?.dispose(),this.quad.geometry.dispose()}},wt=`
#include <common>
#include <color_pars_vertex>
#include <skinning_pars_vertex>

varying vec3 vNormalW;
varying vec3 vPosW;
varying vec3 vViewDirW;
#ifdef USE_MAP
  varying vec2 vMapUv; // base-colour texture (characters); props keep vertex colour
#endif

void main() {
  #ifdef USE_MAP
    vMapUv = uv;
  #endif
  #include <color_vertex>
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  #include <project_vertex>

  vec4 wp = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    wp = instanceMatrix * wp;
  #endif
  wp = modelMatrix * wp;
  vPosW = wp.xyz;
  vNormalW = inverseTransformDirection(transformedNormal, viewMatrix);
  // Orthographic: every pixel looks along the camera's -Z, so the view dir is constant.
  vViewDirW = isOrthographic
    ? normalize(vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]))
    : normalize(cameraPosition - wp.xyz);
}
`,Tt=`
#include <common>
#include <color_pars_fragment>

uniform float uTime;
uniform vec2 uResolution;
uniform float uPixelRatio;
uniform vec3 uLightDir;
uniform vec2 uScreenOrigin;
uniform float uZoom;

varying vec3 vNormalW;
varying vec3 vPosW;
varying vec3 vViewDirW;

#ifdef USE_MAP
  uniform sampler2D map; // sRGB texture: the GPU decodes to linear on sampling
  varying vec2 vMapUv;
#endif

// Unlit base colour: the texture when the material variant has one (see
// StyleManager.#surfaceFor), otherwise vertex/instance colour. Styles do all lighting.
vec3 surfaceBase() {
  #ifdef USE_MAP
    return texture2D(map, vMapUv).rgb;
  #else
    return vColor.rgb;
  #endif
}

float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

// Faceted normal from screen derivatives: low-poly look regardless of mesh normals.
vec3 faceNormal(vec3 posW) { return normalize(cross(dFdx(posW), dFdy(posW))); }

// World-locked screen coordinates in CSS pixels at zoom 1 (see frameUniforms).
vec2 worldLockedScreen() {
  return (gl_FragCoord.xy - uScreenOrigin) / (uPixelRatio * uZoom);
}

vec2 rotate2(vec2 p, float a) {
  float c = cos(a), s = sin(a);
  return mat2(c, -s, s, c) * p;
}

// Sample a tiling noise texture by world position, blended by normal: lets painterly
// breakup wrap any mesh without UVs.
float triplanar(sampler2D tex, vec3 p, vec3 n, float scale) {
  vec3 w = pow(abs(n), vec3(4.0));
  w /= (w.x + w.y + w.z);
  return texture2D(tex, p.zy * scale).r * w.x
       + texture2D(tex, p.xz * scale).r * w.y
       + texture2D(tex, p.xy * scale).r * w.z;
}
`,Et=`
#include <common>
#include <skinning_pars_vertex>

uniform vec2 uResolution;
uniform float uPixelRatio;
uniform float uTime;
uniform float uThickness; // CSS pixels
uniform float uWobble;    // 0..1
uniform float uBoil;      // re-rolls per second (0 = static)
uniform vec3 uLightDir;
uniform float uLightWeight; // 0 = even width; >0 = heavier line on the side facing away from the light

void main() {
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  #include <project_vertex>

  vec3 nV = normalize(transformedNormal);
  #ifdef FLIP_SIDED
    nV = -nV; // BackSide materials get flipped normals from three; we want the outward one
  #endif
  vec2 dir = (projectionMatrix * vec4(nV, 0.0)).xy;
  dir = dir / max(length(dir), 1e-5);

  float frame = uBoil > 0.0 ? floor(uTime * uBoil) : 0.0;
  float n = sin(dot(position, vec3(12.9898, 78.233, 37.719)) * 3.0 + frame * 1.7);
  float width = uThickness * (1.0 + uWobble * n);
  vec3 nW = inverseTransformDirection(nV, viewMatrix);
  width *= 1.0 + uLightWeight * (0.5 - 0.5 * dot(nW, normalize(uLightDir)));

  gl_Position.xy += dir * width * uPixelRatio * gl_Position.w * 2.0 / uResolution;
}
`,Dt=`
uniform vec3 uColor;
void main() {
  gl_FragColor = vec4(uColor, 1.0);
  #include <colorspace_fragment>
}
`,Ot=`
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;function $({name:e,fragmentShader:t,uniforms:n={},defines:r={}}){return new xe({name:e,vertexShader:wt,fragmentShader:t,uniforms:{...Q,...n},defines:r,vertexColors:!0})}function kt(e,t){return new xe({name:`${e.name}+map`,vertexShader:e.vertexShader,fragmentShader:e.fragmentShader,uniforms:{...e.uniforms,map:{value:t}},defines:{...e.defines,USE_MAP:``},vertexColors:!1,side:e.side})}function At({color:e=0,thickness:t=2,wobble:n=0,boil:r=0,lightWeight:i=0}={}){return new xe({name:`Outline`,vertexShader:Et,fragmentShader:Dt,side:1,uniforms:{...Q,uColor:{value:new d(e)},uThickness:{value:t},uWobble:{value:n},uBoil:{value:r},uLightWeight:{value:i}}})}function jt({name:e,fragmentShader:t,uniforms:n={}}){return new xe({name:e,vertexShader:Ot,fragmentShader:t,uniforms:{...Q,tDiffuse:{value:null},...n},depthTest:!1,depthWrite:!1})}var Mt=`
${Tt}
uniform sampler2D uRamp;
uniform vec3 uShadowTint;
uniform float uSpecSize;
uniform float uSpecStrength;
uniform float uRimAmount;
uniform float uRimStrength;

void main() {
  vec3 base = surfaceBase();
  vec3 n = normalize(vNormalW);
  vec3 l = normalize(uLightDir);
  vec3 v = normalize(vViewDirW);

  float halfLambert = dot(n, l) * 0.5 + 0.5;
  float band = texture2D(uRamp, vec2(halfLambert, 0.5)).r;
  vec3 col = mix(base * uShadowTint, base, band);

  vec3 h = normalize(l + v);
  float spec = step(1.0 - uSpecSize, dot(n, h)) * uSpecStrength * band;

  float rimDot = 1.0 - max(dot(n, v), 0.0);
  float rim = smoothstep(1.0 - uRimAmount - 0.01, 1.0 - uRimAmount + 0.01, rimDot) * band;

  col += spec + rim * uRimStrength * base;
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`;function Nt(){let e=Fe(3,.02),t={bands:3,softness:.02},n=$({name:`Toon`,fragmentShader:Mt,uniforms:{uRamp:{value:e},uShadowTint:{value:new d(6974120)},uSpecSize:{value:.035},uSpecStrength:{value:.35},uRimAmount:{value:.28},uRimStrength:{value:.35}}}),r=At({color:1380892,thickness:2.2}),i=n.uniforms,a=r.uniforms,o=()=>Fe(t.bands,t.softness,e);return{id:`toon`,label:`Toon`,blurb:`Stepped ramp, tinted shadows, hard spec, ink outline`,background:new d(0xbfe3f2),surface:n,ground:n,outline:r,post:null,animateOnTwos:!1,controls:[{label:`Ramp bands`,target:t,key:`bands`,min:2,max:6,step:1,onChange:o},{label:`Band softness`,target:t,key:`softness`,min:0,max:.2,step:.005,onChange:o},{label:`Shadow tint`,target:i.uShadowTint,type:`color`},{label:`Spec size`,target:i.uSpecSize,key:`value`,min:0,max:.2,step:.005},{label:`Spec strength`,target:i.uSpecStrength,key:`value`,min:0,max:1,step:.01},{label:`Rim amount`,target:i.uRimAmount,key:`value`,min:0,max:.8,step:.01},{label:`Rim strength`,target:i.uRimStrength,key:`value`,min:0,max:1,step:.01},{label:`Outline px`,target:a.uThickness,key:`value`,min:0,max:6,step:.1},{label:`Outline color`,target:a.uColor,type:`color`}],dispose(){e.dispose(),n.dispose(),r.dispose()}}}var Pt=`
${Tt}
uniform float uDotSize;      // CSS px at zoom 1
uniform float uDotAngle;     // radians
uniform float uDotStart;     // shadow amount where dots begin
uniform vec3 uShadowTint;
uniform vec3 uInk;
uniform float uHatchBelow;   // lighting level under which hatching appears
uniform float uHatchStrength;
uniform float uHighlight;    // flat highlight boost on the lit side

void main() {
  vec3 base = surfaceBase();
  vec3 n = normalize(vNormalW);
  vec3 l = normalize(uLightDir);
  float ndl = max(dot(n, l), 0.0);

  // Halftone grid in world-locked screen space (doesn't swim when the camera pans).
  vec2 p = rotate2(worldLockedScreen(), uDotAngle) / uDotSize;
  vec2 cell = fract(p) - 0.5;
  float d = length(cell);
  float shadow = clamp((1.0 - ndl - uDotStart) / (1.0 - uDotStart), 0.0, 1.0);
  float radius = sqrt(shadow) * 0.72; // area ∝ darkness, like real print
  float aa = fwidth(d) * 0.75;
  float dots = 1.0 - smoothstep(radius - aa, radius + aa, d);

  vec3 col = base * (1.0 + uHighlight * step(0.75, ndl));
  col = mix(col, base * uShadowTint, dots);

  // Diagonal hatching in the deepest shadow.
  float lines = abs(fract((p.x + p.y) * 0.5) - 0.5) * 2.0;
  float hatch = (1.0 - smoothstep(0.25, 0.25 + fwidth(lines) * 1.5, lines)) * step(ndl, uHatchBelow);
  col = mix(col, uInk, hatch * uHatchStrength);

  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`,Ft=`
uniform sampler2D tDiffuse;
uniform vec2 uResolution;
uniform float uTime;
uniform float uPixelRatio;
uniform vec2 uPlateOffset;  // CSS px
uniform float uGrain;
uniform float uPaperTint;
uniform vec3 uPaper;
varying vec2 vUv;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

void main() {
  vec2 o = uPlateOffset * uPixelRatio / uResolution;
  // Misregistered plates: red shifted one way, blue the other.
  float r = texture2D(tDiffuse, vUv + o).r;
  vec2 gb = texture2D(tDiffuse, vUv).gb;
  float b = texture2D(tDiffuse, vUv - o).b;
  vec3 col = vec3(r, gb.x, b);

  col = mix(col, col * uPaper, uPaperTint);
  float g = hash12(floor(vUv * uResolution / uPixelRatio) + floor(uTime * 12.0) * 17.0) - 0.5;
  col += g * uGrain;

  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`;function It(){let e=$({name:`SpiderVerse`,fragmentShader:Pt,uniforms:{uDotSize:{value:6},uDotAngle:{value:Math.PI/4},uDotStart:{value:.38},uShadowTint:{value:new d(4930188)},uInk:{value:new d(854546)},uHatchBelow:{value:.06},uHatchStrength:{value:.75},uHighlight:{value:.12}}}),t=At({color:723216,thickness:3.4,wobble:.45,boil:6}),n=jt({name:`SpiderVersePrint`,fragmentShader:Ft,uniforms:{uPlateOffset:{value:new f(1.6,-1)},uGrain:{value:.035},uPaperTint:{value:.12},uPaper:{value:new d(0xfff1d6)}}}),r=e.uniforms,i=t.uniforms,a=n.uniforms,o={animateOnTwos:!0};return{id:`spiderverse`,label:`Spider-Verse`,blurb:`Halftone dots, hatching, boiling ink, plate offset, animated on twos`,background:new d(0xf7e9c8),surface:e,ground:e,outline:t,post:n,get animateOnTwos(){return o.animateOnTwos},controls:[{label:`Dot size px`,target:r.uDotSize,key:`value`,min:3,max:20,step:.5},{label:`Dot angle`,target:r.uDotAngle,key:`value`,min:0,max:Math.PI/2,step:.01},{label:`Dots start`,target:r.uDotStart,key:`value`,min:0,max:.9,step:.01},{label:`Shadow tint`,target:r.uShadowTint,type:`color`},{label:`Hatch below`,target:r.uHatchBelow,key:`value`,min:0,max:.6,step:.01},{label:`Hatch strength`,target:r.uHatchStrength,key:`value`,min:0,max:1,step:.01},{label:`Outline px`,target:i.uThickness,key:`value`,min:0,max:8,step:.1},{label:`Line wobble`,target:i.uWobble,key:`value`,min:0,max:1,step:.01},{label:`Line boil /s`,target:i.uBoil,key:`value`,min:0,max:12,step:1},{label:`Plate offset X`,target:a.uPlateOffset.value,key:`x`,min:-6,max:6,step:.1},{label:`Plate offset Y`,target:a.uPlateOffset.value,key:`y`,min:-6,max:6,step:.1},{label:`Paper grain`,target:a.uGrain,key:`value`,min:0,max:.15,step:.005},{label:`Animate on twos`,target:o,key:`animateOnTwos`,type:`bool`}],dispose(){e.dispose(),t.dispose(),n.dispose()}}}var Lt=`
${Tt}
uniform sampler2D uBrush;
uniform float uBrushScale;
uniform float uBrushBreakup;
uniform float uStrokeContrast;
uniform float uTerminatorPos;
uniform float uSoftness;
uniform vec3 uKey;
uniform vec3 uShadow;
uniform vec3 uSkyFill;
uniform vec3 uGroundBounce;
uniform float uFill;
uniform vec3 uTerminatorTint;
uniform float uTerminator;
uniform float uSheen;
uniform float uSheenSize;
uniform vec3 uRimColor;
uniform float uRimWidth;
uniform float uRimStrength;
uniform float uSaturation;
uniform vec3 uKeyDir;    // Arcane's own key: side light, not the scene's frontal sun
uniform float uExposure;

void main() {
  vec3 base = surfaceBase();
  vec3 n = normalize(vNormalW);
  vec3 l = normalize(uKeyDir);
  vec3 v = normalize(vViewDirW);

  float b = triplanar(uBrush, vPosW, n, uBrushScale);
  float k = dot(n, l) + (b - 0.5) * uBrushBreakup;
  float t = smoothstep(uTerminatorPos - uSoftness, uTerminatorPos + uSoftness, k);

  // Shadow = dark base + coloured bounce (sky from above, warm bounce from below).
  vec3 fill = mix(uGroundBounce, uSkyFill, n.y * 0.5 + 0.5) * uFill;
  vec3 shadowCol = base * (uShadow + fill);
  vec3 litCol = base * uKey;
  vec3 col = mix(shadowCol, litCol, t);

  // Saturated warm band where light turns into shadow.
  float band = clamp(t * (1.0 - t) * 4.0, 0.0, 1.0);
  col = mix(col, col * uTerminatorTint, band * uTerminator);

  // Brush strokes: value variation that reads most in the light, like thick paint.
  col *= 1.0 + (b - 0.5) * uStrokeContrast * (0.35 + 0.65 * t);

  // Painted sheen: a soft specular cut into a shape rather than a smooth falloff.
  vec3 h = normalize(l + v);
  float sh = dot(n, h) + (b - 0.5) * 0.12;
  col += uKey * base * smoothstep(1.0 - uSheenSize, 1.0 - uSheenSize * 0.6, sh) * uSheen * t;

  // Thin kicker rim, strongest on the shadow side.
  float fres = 1.0 - max(dot(n, v), 0.0);
  float rim = smoothstep(1.0 - uRimWidth, 1.0 - uRimWidth * 0.4, fres) * (0.25 + 0.75 * (1.0 - t));
  col += uRimColor * rim * uRimStrength;

  col *= uExposure;
  col = mix(vec3(luma(col)), col, uSaturation);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`,Rt=`
#define MAX_R 6
uniform sampler2D tDiffuse;
uniform sampler2D tDepth;
uniform vec2 uResolution;
uniform float uPixelRatio;
uniform float uTime;
uniform float uNear;
uniform float uFar;
uniform int uRadius;
uniform float uHazeFocus;
uniform float uHazeStart;
uniform float uHazeEnd;
uniform float uHaze;
uniform vec3 uHazeColor;
uniform vec2 uShaftOrigin;
uniform vec2 uShaftDir;
uniform float uShaftWidth;
uniform float uShaft;
uniform vec3 uShaftColor;
uniform float uDust;
uniform vec3 uShadowTone;
uniform vec3 uHighlightTone;
uniform float uContrast;
uniform float uCanvas;
uniform float uVignette;
varying vec2 vUv;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }

void main() {
  // --- Kuwahara paint flattening
  vec2 texel = 1.0 / uResolution;
  vec3 m[4];
  vec3 s[4];
  for (int q = 0; q < 4; q++) { m[q] = vec3(0.0); s[q] = vec3(0.0); }
  for (int y = -MAX_R; y <= MAX_R; y++) {
    if (abs(y) > uRadius) continue;
    for (int x = -MAX_R; x <= MAX_R; x++) {
      if (abs(x) > uRadius) continue;
      vec3 c = texture2D(tDiffuse, vUv + vec2(float(x), float(y)) * texel).rgb;
      vec3 c2 = c * c;
      if (x <= 0 && y <= 0) { m[0] += c; s[0] += c2; }
      if (x >= 0 && y <= 0) { m[1] += c; s[1] += c2; }
      if (x <= 0 && y >= 0) { m[2] += c; s[2] += c2; }
      if (x >= 0 && y >= 0) { m[3] += c; s[3] += c2; }
    }
  }
  float count = float((uRadius + 1) * (uRadius + 1));
  vec3 col = m[0] / count;
  float best = 1e9;
  for (int q = 0; q < 4; q++) {
    vec3 mean = m[q] / count;
    vec3 var = abs(s[q] / count - mean * mean);
    float sigma = var.r + var.g + var.b;
    if (sigma < best) { best = sigma; col = mean; }
  }

  // --- Depth haze (ortho depth is linear): things behind the focus fade into air.
  float depth = uNear + texture2D(tDepth, vUv).r * (uFar - uNear);
  float haze = smoothstep(uHazeStart, uHazeEnd, depth - uHazeFocus) * uHaze;
  col = mix(col, uHazeColor, haze);

  // --- Light shaft from a corner, streaked into rays, with drifting dust.
  float aspect = uResolution.x / uResolution.y;
  vec2 p = (vUv - uShaftOrigin) * vec2(aspect, 1.0);
  vec2 dir = normalize(uShaftDir);
  float along = dot(p, dir);
  float across = dot(p, vec2(-dir.y, dir.x));
  float width = uShaftWidth * (0.35 + along);
  float beam = (1.0 - smoothstep(0.0, width, abs(across)))
             * smoothstep(0.0, 0.15, along) * (1.0 - smoothstep(0.5, 1.4, along));
  float r = across / (along + 0.2);
  float rays = 0.55 + 0.45 * sin(r * 37.0 + 1.3) * sin(r * 13.0 + uTime * 0.15);
  col += uShaftColor * beam * rays * uShaft;

  vec2 px = vUv * uResolution / uPixelRatio; // CSS px
  vec2 g = (px + vec2(uTime * 5.0, -uTime * 3.0)) / 22.0;
  vec2 id = floor(g);
  vec2 f = fract(g) - 0.5;
  vec2 off = (vec2(hash12(id + 3.1), hash12(id + 7.7)) - 0.5) * 0.6;
  float mote = step(0.92, hash12(id)) * (1.0 - smoothstep(0.02, 0.07, length(f - off)));
  mote *= 0.5 + 0.5 * sin(uTime * 1.7 + hash12(id) * 40.0);
  col += uShaftColor * mote * uDust * (0.15 + beam * 2.0);

  // --- Grade: teal shadows / warm highlights, gentle S-curve.
  float lum = luma(col);
  col *= mix(uShadowTone, uHighlightTone, smoothstep(0.03, 0.45, lum));
  vec3 cc = clamp(col, 0.0, 1.0);
  col = mix(col, cc * cc * (3.0 - 2.0 * cc), uContrast);

  // --- Canvas weave, grain, vignette.
  float weave = sin(px.x * 1.9) * sin(px.y * 1.9) * 0.5 + 0.5;
  float grain = hash12(floor(px)) - 0.5;
  col *= 1.0 + (weave - 0.5) * uCanvas + grain * uCanvas * 0.6;
  vec2 q2 = vUv - 0.5;
  col *= mix(1.0, 1.0 - dot(q2, q2) * 2.4, uVignette);

  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`;function zt(){let e=Ie(128,7),t=()=>({uBrush:{value:e},uBrushScale:{value:.6},uBrushBreakup:{value:.4},uStrokeContrast:{value:.32},uTerminatorPos:{value:.05},uSoftness:{value:.09},uKey:{value:new d(1.12,.98,.82)},uShadow:{value:new d(.17,.16,.22)},uSkyFill:{value:new d(.07,.22,.24)},uGroundBounce:{value:new d(.26,.14,.08)},uFill:{value:1},uTerminatorTint:{value:new d(1.35,.72,.55)},uTerminator:{value:.7},uSheen:{value:.18},uSheenSize:{value:.12},uRimColor:{value:new d(5234888)},uRimWidth:{value:.22},uRimStrength:{value:.35},uSaturation:{value:1.08},uKeyDir:{value:new a(-.85,.75,.15).normalize()},uExposure:{value:1}}),n=$({name:`Arcane`,fragmentShader:Lt,uniforms:t()}),r=t();r.uBrush=n.uniforms.uBrush,r.uKeyDir=n.uniforms.uKeyDir,r.uExposure.value=.55,r.uSaturation.value=.85,r.uRimStrength.value=0;let i=$({name:`ArcaneGround`,fragmentShader:Lt,uniforms:r}),o=i.uniforms,s=At({color:1970704,thickness:1,wobble:.35,lightWeight:1.2}),c=jt({name:`ArcanePaint`,fragmentShader:Rt,uniforms:{tDepth:{value:null},uNear:{value:.1},uFar:{value:200},uRadius:{value:3},uHazeFocus:{value:D.DISTANCE},uHazeStart:{value:2},uHazeEnd:{value:14},uHaze:{value:.55},uHazeColor:{value:new d(3099205)},uShaftOrigin:{value:new f(.08,1.05)},uShaftDir:{value:new f(.55,-.85)},uShaftWidth:{value:.16},uShaft:{value:.22},uShaftColor:{value:new d(0xffd79a)},uDust:{value:.6},uShadowTone:{value:new d(.8,.97,1)},uHighlightTone:{value:new d(1.07,1,.88)},uContrast:{value:.35},uCanvas:{value:.06},uVignette:{value:.65}}}),l=n.uniforms,u=s.uniforms,p=c.uniforms;return{id:`arcane`,label:`Arcane`,blurb:`Chiaroscuro key, coloured bounce, warm terminator, brush strokes, haze, light shaft`,background:new d(1450271),surface:n,ground:i,outline:s,post:c,animateOnTwos:!1,controls:[{label:`Key from side`,target:l.uKeyDir.value,key:`x`,min:-1,max:1,step:.01},{label:`Key height`,target:l.uKeyDir.value,key:`y`,min:.1,max:1.5,step:.01},{label:`Key front/back`,target:l.uKeyDir.value,key:`z`,min:-1,max:1,step:.01},{label:`Shadow edge`,target:l.uTerminatorPos,key:`value`,min:-.6,max:.6,step:.01},{label:`Edge softness`,target:l.uSoftness,key:`value`,min:.01,max:.5,step:.01},{label:`Brush breakup`,target:l.uBrushBreakup,key:`value`,min:0,max:1.2,step:.01},{label:`Stroke contrast`,target:l.uStrokeContrast,key:`value`,min:0,max:1,step:.01},{label:`Brush scale`,target:l.uBrushScale,key:`value`,min:.05,max:3,step:.01},{label:`Shadow depth`,target:l.uShadow,type:`color`},{label:`Sky fill`,target:l.uSkyFill,type:`color`},{label:`Ground bounce`,target:l.uGroundBounce,type:`color`},{label:`Fill amount`,target:l.uFill,key:`value`,min:0,max:3,step:.01},{label:`Warm terminator`,target:l.uTerminator,key:`value`,min:0,max:1.5,step:.01},{label:`Sheen`,target:l.uSheen,key:`value`,min:0,max:1,step:.01},{label:`Rim color`,target:l.uRimColor,type:`color`},{label:`Rim strength`,target:l.uRimStrength,key:`value`,min:0,max:1.5,step:.01},{label:`Floor exposure`,target:o.uExposure,key:`value`,min:.2,max:1.2,step:.01},{label:`Saturation`,target:l.uSaturation,key:`value`,min:0,max:2,step:.01},{label:`Line px`,target:u.uThickness,key:`value`,min:0,max:4,step:.1},{label:`Paint radius`,target:p.uRadius,key:`value`,min:0,max:6,step:1},{label:`Haze`,target:p.uHaze,key:`value`,min:0,max:1,step:.01},{label:`Haze color`,target:p.uHazeColor,type:`color`},{label:`Light shaft`,target:p.uShaft,key:`value`,min:0,max:1,step:.01},{label:`Shaft color`,target:p.uShaftColor,type:`color`},{label:`Dust`,target:p.uDust,key:`value`,min:0,max:2,step:.01},{label:`Grade contrast`,target:p.uContrast,key:`value`,min:0,max:1,step:.01},{label:`Canvas texture`,target:p.uCanvas,key:`value`,min:0,max:.3,step:.005},{label:`Vignette`,target:p.uVignette,key:`value`,min:0,max:1,step:.01}],dispose(){e.dispose(),n.dispose(),i.dispose(),s.dispose(),c.dispose()}}}var Bt=`
${Tt}
uniform vec3 uSky;
uniform vec3 uGround;
uniform float uAmbient;
uniform float uSun;
uniform float uFaceted;

void main() {
  vec3 base = surfaceBase();
  vec3 n = normalize(mix(normalize(vNormalW), faceNormal(vPosW), uFaceted));
  vec3 l = normalize(uLightDir);
  float ndl = max(dot(n, l), 0.0);
  vec3 hemi = mix(uGround, uSky, n.y * 0.5 + 0.5);
  vec3 col = base * (hemi * uAmbient + ndl * uSun);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`;function Vt(){let e=$({name:`Flat`,fragmentShader:Bt,uniforms:{uSky:{value:new d(0xdfeeff)},uGround:{value:new d(9075302)},uAmbient:{value:.55},uSun:{value:.75},uFaceted:{value:1}}}),t=e.uniforms;return{id:`flat`,label:`Flat`,blurb:`Faceted lambert + hemisphere ambient. Baseline: no outline, no post`,background:new d(0xcfd8dc),surface:e,ground:e,outline:null,post:null,animateOnTwos:!1,controls:[{label:`Faceted`,target:t.uFaceted,key:`value`,min:0,max:1,step:.01},{label:`Sun`,target:t.uSun,key:`value`,min:0,max:2,step:.01},{label:`Ambient`,target:t.uAmbient,key:`value`,min:0,max:1.5,step:.01},{label:`Sky`,target:t.uSky,type:`color`},{label:`Ground bounce`,target:t.uGround,type:`color`}],dispose(){e.dispose()}}}var Ht=`
${Tt}
uniform sampler2D uBrush;
uniform float uBrushScale;
uniform float uEdgeBreakup;
uniform float uShadowEdge;
uniform vec3 uShadowTint;
uniform float uSpotBlack;
uniform vec3 uInk;
uniform float uHighlightEdge;
uniform float uHighlight;
uniform float uFeather;
uniform float uFeatherSpacing;
uniform vec3 uRimColor;
uniform vec3 uRimDir;
uniform float uRimWidth;
uniform float uRimStrength;
uniform float uSaturation;
uniform float uValue;

void main() {
  vec3 base = surfaceBase();
  vec3 n = normalize(vNormalW);
  vec3 l = normalize(uLightDir);
  vec3 v = normalize(vViewDirW);

  // Lighting value, pushed around by painted noise so shadow shapes look hand-cut.
  float b = triplanar(uBrush, vPosW, n, uBrushScale);
  float k = dot(n, l) + (b - 0.5) * uEdgeBreakup;
  float aa = fwidth(k) * 0.75 + 1e-4;

  float lit = smoothstep(uShadowEdge - aa, uShadowEdge + aa, k);
  vec3 col = mix(base * uShadowTint, base, lit);

  // Flat painted highlight on the most-lit planes.
  float hi = smoothstep(uHighlightEdge - aa, uHighlightEdge + aa, k);
  col = mix(col, base * (1.0 + uHighlight), hi);

  // Ink feathering: short parallel strokes in a band just inside the shadow edge.
  vec2 sp = rotate2(worldLockedScreen(), 0.95);
  float stripe = abs(fract(sp.y / uFeatherSpacing) - 0.5) * 2.0;
  float dash = texture2D(uBrush, sp * vec2(0.006, 0.08)).r;
  float band = smoothstep(uShadowEdge - 0.45, uShadowEdge - 0.08, k) * (1.0 - lit);
  float strokes = (1.0 - smoothstep(0.22, 0.22 + fwidth(stripe) * 1.5, stripe)) * step(0.5, dash) * band;
  col = mix(col, uInk, strokes * uFeather);

  // Spot blacks: deepest shadow becomes solid ink.
  float spot = 1.0 - smoothstep(uSpotBlack - aa, uSpotBlack + aa, k);
  col = mix(col, uInk, spot);

  // Hard rim light on edges facing the rim direction.
  float fres = 1.0 - max(dot(n, v), 0.0);
  float fa = fwidth(fres) + 1e-4;
  float rim = smoothstep(1.0 - uRimWidth - fa, 1.0 - uRimWidth + fa, fres)
            * smoothstep(0.05, 0.3, dot(n, normalize(uRimDir)));
  col = mix(col, uRimColor, rim * uRimStrength);

  col *= uValue;
  col = mix(vec3(luma(col)), col, uSaturation);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`,Ut=`
uniform sampler2D tDiffuse;
uniform sampler2D tDepth;
uniform vec2 uResolution;
uniform float uPixelRatio;
uniform float uNear;
uniform float uFar;
uniform float uLineWidth;
uniform float uDepthEdge;
uniform vec3 uInk;
uniform float uSaturation;
uniform float uContrast;
uniform float uVignette;
uniform vec3 uVignetteColor;
varying vec2 vUv;

float depthAt(vec2 uv) { return texture2D(tDepth, uv).r * (uFar - uNear); } // ortho: linear

void main() {
  vec2 o = uLineWidth * uPixelRatio / uResolution;
  float d = depthAt(vUv);
  float far = max(
    max(depthAt(vUv + vec2(o.x, 0.0)), depthAt(vUv - vec2(o.x, 0.0))),
    max(depthAt(vUv + vec2(0.0, o.y)), depthAt(vUv - vec2(0.0, o.y))));
  // Only the nearer side of a depth break gets the line, like a contour drawn on the object.
  float edge = smoothstep(uDepthEdge, uDepthEdge * 1.6, far - d);

  vec3 col = texture2D(tDiffuse, vUv).rgb;
  float y = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(y), col, uSaturation);
  col = max((col - 0.18) * uContrast + 0.18, 0.0); // pivot around linear mid-grey
  col = mix(col, uInk, edge);

  vec2 q = vUv - 0.5;
  col = mix(col, col * uVignetteColor, clamp(dot(q, q) * 2.5 * uVignette, 0.0, 1.0));

  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`;function Wt(){let e=Ie(128,23),t=()=>({uBrush:{value:e},uBrushScale:{value:.9},uEdgeBreakup:{value:.45},uShadowEdge:{value:.12},uShadowTint:{value:new d(7300247)},uSpotBlack:{value:-.45},uInk:{value:new d(1183254)},uHighlightEdge:{value:.82},uHighlight:{value:.14},uFeather:{value:.85},uFeatherSpacing:{value:4.5},uRimColor:{value:new d(8257480)},uRimDir:{value:new a(.9,.25,-.25)},uRimWidth:{value:.3},uRimStrength:{value:.9},uSaturation:{value:1.1},uValue:{value:1}}),n=$({name:`Hades`,fragmentShader:Ht,uniforms:t()}),r=t();r.uBrush=n.uniforms.uBrush,r.uValue.value=.62,r.uSaturation.value=.78,r.uRimStrength.value=0,r.uFeather.value=.4;let i=$({name:`HadesGround`,fragmentShader:Ht,uniforms:r}),o=i.uniforms,s=At({color:788751,thickness:3,wobble:.25,lightWeight:1.4}),c=jt({name:`HadesInk`,fragmentShader:Ut,uniforms:{tDepth:{value:null},uNear:{value:.1},uFar:{value:200},uLineWidth:{value:1.6},uDepthEdge:{value:.1},uInk:{value:new d(788751)},uSaturation:{value:1},uContrast:{value:1.08},uVignette:{value:.75},uVignetteColor:{value:new d(1849908)}}}),l=n.uniforms,u=s.uniforms,f=c.uniforms;return{id:`hades`,label:`Hades`,blurb:`Hard cut shadows, spot blacks, ink feathering, hard rim, heavy inked contours`,background:new d(2046771),surface:n,ground:i,outline:s,post:c,animateOnTwos:!1,controls:[{label:`Shadow edge`,target:l.uShadowEdge,key:`value`,min:-.6,max:.8,step:.01},{label:`Edge breakup`,target:l.uEdgeBreakup,key:`value`,min:0,max:1.2,step:.01},{label:`Brush scale`,target:l.uBrushScale,key:`value`,min:.1,max:3,step:.01},{label:`Shadow tint`,target:l.uShadowTint,type:`color`},{label:`Spot black below`,target:l.uSpotBlack,key:`value`,min:-1,max:.3,step:.01},{label:`Feather strokes`,target:l.uFeather,key:`value`,min:0,max:1,step:.01},{label:`Feather spacing px`,target:l.uFeatherSpacing,key:`value`,min:2,max:12,step:.5},{label:`Highlight above`,target:l.uHighlightEdge,key:`value`,min:.3,max:1.2,step:.01},{label:`Highlight boost`,target:l.uHighlight,key:`value`,min:0,max:.6,step:.01},{label:`Rim color`,target:l.uRimColor,type:`color`},{label:`Rim width`,target:l.uRimWidth,key:`value`,min:0,max:.8,step:.01},{label:`Rim strength`,target:l.uRimStrength,key:`value`,min:0,max:1,step:.01},{label:`Saturation`,target:l.uSaturation,key:`value`,min:0,max:2,step:.01},{label:`Floor brightness`,target:o.uValue,key:`value`,min:.2,max:1.2,step:.01},{label:`Floor saturation`,target:o.uSaturation,key:`value`,min:0,max:1.5,step:.01},{label:`Contour px`,target:u.uThickness,key:`value`,min:0,max:8,step:.1},{label:`Contour shadow weight`,target:u.uLightWeight,key:`value`,min:0,max:3,step:.05},{label:`Contour wobble`,target:u.uWobble,key:`value`,min:0,max:1,step:.01},{label:`Overlap lines px`,target:f.uLineWidth,key:`value`,min:0,max:4,step:.1},{label:`Overlap depth`,target:f.uDepthEdge,key:`value`,min:.02,max:1,step:.01},{label:`Grade contrast`,target:f.uContrast,key:`value`,min:.8,max:1.4,step:.01},{label:`Vignette`,target:f.uVignette,key:`value`,min:0,max:1,step:.01}],dispose(){e.dispose(),n.dispose(),i.dispose(),s.dispose(),c.dispose()}}}var Gt=[Nt,It,zt,Wt,Vt],Kt={spiderverse:{"Dot size px":3,"Dot angle":.24,"Dots start":.68,"Shadow tint":`#4b3a8c`,"Hatch below":.22,"Hatch strength":.36,"Outline px":1.5,"Line wobble":.47,"Line boil /s":7,"Plate offset X":1,"Plate offset Y":-1,"Paper grain":.05,"Animate on twos":!0},hades:{"Shadow edge":-.01,"Edge breakup":.4,"Brush scale":.93,"Shadow tint":`#6f6497`,"Spot black below":-.48,"Feather strokes":.44,"Feather spacing px":2,"Highlight above":.54,"Highlight boost":.29,"Rim color":`#7dffc8`,"Rim width":.14,"Rim strength":.51,Saturation:1.1,"Floor brightness":.62,"Floor saturation":.78,"Contour px":1,"Contour shadow weight":1.4,"Contour wobble":.25,"Overlap lines px":1.6,"Overlap depth":.09,"Grade contrast":1.03,Vignette:.75},arcane:{"Key from side":-.46,"Key height":.69,"Key front/back":.35,"Shadow edge":.05,"Edge softness":.3,"Brush breakup":.88,"Stroke contrast":.44,"Brush scale":2.05,"Shadow depth":`#736f81`,"Sky fill":`#4b8186`,"Ground bounce":`#8b6950`,"Fill amount":1,"Warm terminator":.7,Sheen:.19,"Rim color":`#4fe0c8`,"Rim strength":.35,"Floor exposure":.57,Saturation:1.08,"Line px":.9,"Paint radius":1,Haze:.64,"Haze color":`#2f4a45`,"Light shaft":.12,"Shaft color":`#ffd79a`,Dust:1.55,"Grade contrast":.35,"Canvas texture":.095,Vignette:.65}},qt={CHANGED:`presets:changed`,STATUS:`presets:status`},Jt=`presets`;function Yt(e){let t={};for(let n of e.controls)if(n.type===`color`){let e=n.target.isColor?n.target:n.target.value;t[n.label]=`#${e.getHexString()}`}else t[n.label]=n.target[n.key];return t}function Xt(e,t){for(let n of e.controls){if(!(n.label in t))continue;let e=t[n.label];if(n.type===`color`){if(typeof e!=`string`||!/^#[0-9a-f]{6}$/i.test(e))continue;(n.target.isColor?n.target:n.target.value).set(e)}else if(n.type===`bool`)n.target[n.key]=!!e,n.onChange?.();else{let t=Number(e);if(!Number.isFinite(t))continue;n.target[n.key]=Math.min(n.max??t,Math.max(n.min??t,t)),n.onChange?.()}}}var Zt=class{constructor(e){this.defaults=new Map(e.map(e=>[e.id,Yt(e)])),this.presets=[],this.db=null,this.status=`Saving needs the published page. Copy values works here.`,this.#e()}get available(){return!!this.db}forStyle(e){return this.presets.filter(t=>t.style===e).sort((e,t)=>(t.savedAt||``).localeCompare(e.savedAt||``))}async#e(){let e=null;try{e=await window.claude?.use?.(`db`)??null}catch{e=null}if(!e)return;this.db=e,this.#t(`Loading saved presets…`);let t=setTimeout(()=>this.#t(`Can't reach saved presets yet.`),1e4);e.collection(Jt).onSnapshot(e=>{e.metadata.fromCache||clearTimeout(t),this.presets=e.docs.map(e=>({id:e.id,...e.data()})),this.#t(`Presets save to this page. Claude can read them.`),A.emit(qt.CHANGED)},e=>{clearTimeout(t),this.#t(e.code===`revoked`?`Saving is off for this view.`:`Presets unavailable (${e.code}).`)}),A.emit(qt.CHANGED)}#t(e){this.status=e,A.emit(qt.STATUS,e)}async save(e,t){if(!this.db)return;let n=String(t||``).trim().slice(0,60)||`${e.label} ${new Date().toLocaleString()}`;try{await this.db.collection(Jt).add({style:e.id,name:n,values:Yt(e),pick:!1,savedAt:new Date().toISOString()}),this.#t(`Saved "${n}".`)}catch(e){this.#t(e?.code===`invalid_argument`?`You can view presets but can't save them.`:`Save failed (${e?.code??`error`}).`)}}async remove(e){if(this.db)try{await this.db.doc(`${Jt}/${e.id}`).delete(),this.#t(`Deleted "${e.name}".`)}catch(e){this.#t(`Delete failed (${e?.code??`error`}).`)}}async pick(e){if(this.db)try{for(let t of this.forStyle(e.style)){let n=t.id===e.id;!!t.pick!==n&&await this.db.doc(`${Jt}/${t.id}`).update({pick:n})}this.#t(`"${e.name}" is your pick for this style.`)}catch(e){this.#t(`Couldn't mark the pick (${e?.code??`error`}).`)}}},Qt=class{constructor({scene:e,renderer:t,camera:n,post:r}){this.scene=e,this.renderer=t,this.camera=n,this.post=r,this.styles=Gt.map(e=>e());for(let e of this.styles)Kt[e.id]&&Xt(e,Kt[e.id]);this.byId=new Map(this.styles.map(e=>[e.id,e])),this.entries=[],this.outlineGeoCache=new WeakMap,this.mapVariants=new Map,this.current=null,A.on(M.STYLE_REQUEST,({id:e})=>this.setStyle(e))}register(e,{outline:t=!0,ground:n=!1,map:r=null}={}){let i={mesh:e,ground:n,map:r,outlineMesh:null};return t&&(i.outlineMesh=this.#n(e)),this.entries.push(i),this.current&&this.#e(i,this.current),i}setStyle(e){let t=this.byId.get(e)??this.styles[0];this.current=t;for(let e of this.entries)this.#e(e,t);this.scene.background=t.background,this.post.setMaterial(t.post),P.styleId=t.id;try{localStorage.setItem(oe.STORAGE_KEY,t.id)}catch{}A.emit(M.STYLE_CHANGED,{id:t.id,style:t})}savedStyleId(){try{return localStorage.getItem(oe.STORAGE_KEY)||oe.DEFAULT}catch{return oe.DEFAULT}}precompileAll(){let e=this.current?.id;for(let e of this.styles){for(let t of this.entries)this.#e(t,e);this.post.setMaterial(e.post),this.renderer.setRenderTarget(e.post?this.post.target:null),this.renderer.compile(this.scene,this.camera),this.renderer.setRenderTarget(null),e.post&&this.post.compile(e.post)}e&&this.setStyle(e)}#e(e,t){e.mesh.material=e.ground?t.ground:this.#t(t,e.map),e.outlineMesh&&(e.outlineMesh.visible=!!t.outline,t.outline&&(e.outlineMesh.material=t.outline))}#t(e,t){if(!t)return e.surface;let n=`${e.id}|${t.uuid}`,r=this.mapVariants.get(n);return r||(r=kt(e.surface,t),this.mapVariants.set(n,r)),r}#n(e){let t=this.#r(e.geometry),n;return e.isSkinnedMesh?(n=new Ce(t),n.bindMode=e.bindMode,n.bind(e.skeleton,e.bindMatrix)):e.isInstancedMesh?(n=new ye(t,void 0,e.count),n.instanceMatrix=e.instanceMatrix,n.count=e.count,n.computeBoundingSphere()):n=new j(t),n.name=`${e.name||`mesh`}:outline`,n.frustumCulled=e.frustumCulled,n.visible=!1,e.add(n),n}#r(e){let t=this.outlineGeoCache.get(e);if(t)return t;let n=new i;n.setAttribute(`position`,e.getAttribute(`position`).clone());for(let t of[`skinIndex`,`skinWeight`]){let r=e.getAttribute(t);r&&n.setAttribute(t,r.clone())}e.index&&n.setIndex(e.index.clone());let r=he(n,1e-4);return r.computeVertexNormals(),n.dispose(),this.outlineGeoCache.set(e,r),r}dispose(){this.styles.forEach(e=>e.dispose()),this.mapVariants.forEach(e=>e.dispose()),this.mapVariants.clear()}},$t=class{constructor(e,{hidden:t=!1}={}){this.el=document.createElement(`div`),this.el.className=`panel debug${t?` hidden`:``}`,this.el.innerHTML=`
      <div class="row"><span>FPS</span><b data-k="fps">–</b></div>
      <div class="row"><span>Frame</span><b data-k="ms">–</b></div>
      <div class="row"><span>Draw calls</span><b data-k="calls">–</b></div>
      <div class="row"><span>Triangles</span><b data-k="tris">–</b></div>
      <div class="row"><span>Programs</span><b data-k="programs">–</b></div>
      <div class="row"><span>Geo / Tex</span><b data-k="mem">–</b></div>
      <div class="row"><span>Pixel ratio</span><b data-k="dpr">–</b></div>
      <div class="row"><span>Character</span><b data-k="model">loading</b></div>`,e.appendChild(this.el),this.fields=Object.fromEntries([...this.el.querySelectorAll(`[data-k]`)].map(e=>[e.dataset.k,e])),A.on(M.PLAYER_MODEL,({status:e,detail:t})=>{this.fields.model.textContent=e,this.fields.model.title=t??``,this.fields.model.className=e===`fallback`?`bad`:``,e===`fallback`&&t&&(this.fields.model.textContent=`fallback: ${String(t).slice(0,48)}`)}),this.fps=60,this.ms=16.7,this.lastDom=0,window.addEventListener(`keydown`,e=>{e.code===`Backquote`&&this.toggle()})}toggle(){this.el.classList.toggle(`hidden`)}update(e,t,n,r){if(e>0){let t=ge.FPS_SMOOTHING;this.fps=this.fps*t+1/e*(1-t),this.ms=this.ms*t+e*1e3*(1-t)}if(t-this.lastDom<ge.PANEL_UPDATE_MS)return;this.lastDom=t;let{calls:i,triangles:a}=n.render,o=this.fields;o.fps.textContent=this.fps.toFixed(0),o.fps.className=this.fps<50?this.fps<30?`bad`:`warn`:``,o.ms.textContent=`${this.ms.toFixed(1)} ms`,o.calls.textContent=`${i} / ${ge.DRAW_CALL_BUDGET}`,o.calls.className=i>ge.DRAW_CALL_BUDGET?`bad`:``,o.tris.textContent=a.toLocaleString(),o.tris.className=a>ge.TRIANGLE_BUDGET?`bad`:``,o.programs.textContent=n.programs?.length??`–`,o.mem.textContent=`${n.memory.geometries} / ${n.memory.textures}`,o.dpr.textContent=r.toFixed(2)}},en=class{constructor(e,t,{collapsed:n=!1}={}){this.controlsOpen=!n,this.styles=t,this.el=document.createElement(`div`),this.el.className=`panel styles`,this.el.innerHTML=`<div class="buttons"></div><div class="blurb"></div>`,e.appendChild(this.el),this.buttons=new Map;let r=this.el.querySelector(`.buttons`);t.forEach((e,t)=>{let n=document.createElement(`button`);n.innerHTML=`<kbd>${t+1}</kbd>${e.label}`,n.addEventListener(`click`,()=>A.emit(M.STYLE_REQUEST,{id:e.id})),r.appendChild(n),this.buttons.set(e.id,n)}),this.blurb=this.el.querySelector(`.blurb`),this.gui=null,this.style=null,this.presets=new Zt(t),this.presetUi={name:``},A.on(M.STYLE_CHANGED,({style:e})=>this.#e(e)),A.on(qt.CHANGED,()=>this.#n()),A.on(qt.STATUS,e=>{this.statusEl&&(this.statusEl.textContent=e)})}#e(e){this.buttons.forEach((t,n)=>t.classList.toggle(`active`,n===e.id)),this.blurb.textContent=e.blurb,this.gui?.destroy(),this.gui=new me({title:`${e.label} controls`,width:260,autoPlace:!1}),this.gui.domElement.classList.add(`style-gui`),document.body.appendChild(this.gui.domElement),this.style=e;for(let t of e.controls)this.#a(t);this.#t(),this.controlsOpen||this.gui.close(),this.gui.domElement.hidden=!!this.hidden,this.gui.onOpenClose(e=>{e===this.gui&&(this.controlsOpen=!e._closed)})}#t(){let e=this.style,t=this.gui.addFolder(`Presets`);t.domElement.classList.add(`presets`),this.statusEl=document.createElement(`div`),this.statusEl.className=`preset-status`,this.statusEl.textContent=this.presets.status,t.$children.prepend(this.statusEl),this.presets.available&&(t.add(this.presetUi,`name`).name(`Preset name`),t.add({save:()=>this.presets.save(e,this.presetUi.name)},`save`).name(`Save preset`)),t.add({copy:()=>this.#i()},`copy`).name(`Copy values (JSON)`),t.add({reset:()=>this.#r(this.presets.defaults.get(e.id))},`reset`).name(`Reset to defaults`),this.listFolder=t.addFolder(`Saved`),this.#n()}#n(){let e=this.listFolder;if(!e||!this.style)return;e.controllersRecursive().forEach(e=>e.destroy()),e.foldersRecursive().forEach(e=>e.destroy());let t=this.presets.forStyle(this.style.id);if(e.domElement.hidden=!this.presets.available,!t.length)e.add({none:()=>{}},`none`).name(`No saved presets yet`).disable();else for(let n of t){let t=e.addFolder(`${n.pick?`★ `:``}${n.name}`);t.add({load:()=>this.#r(n.values)},`load`).name(`Load`),n.pick||t.add({pick:()=>this.presets.pick(n)},`pick`).name(`Mark as my pick`),t.add({del:()=>this.presets.remove(n)},`del`).name(`Delete`),t.close()}}#r(e){e&&(Xt(this.style,e),this.gui.controllersRecursive().forEach(e=>e.updateDisplay()),this.#e(this.style))}async#i(){let e=JSON.stringify({style:this.style.id,values:Yt(this.style)},null,2);try{await navigator.clipboard.writeText(e),this.statusEl&&(this.statusEl.textContent=`Copied values to the clipboard.`)}catch{this.statusEl&&(this.statusEl.textContent=`Copy was blocked. Values are logged to the console.`),console.log(e)}}setHidden(e){this.hidden=e,this.gui&&(this.gui.domElement.hidden=e)}toggleControls(){this.gui&&(this.controlsOpen=this.gui._closed,this.gui.openAnimated(this.controlsOpen))}#a(e){if(e.type===`color`){let t=e.target.isColor?e.target:e.target.value,n={hex:`#${t.getHexString()}`};this.gui.addColor(n,`hex`).name(e.label).onChange(e=>t.set(e))}else e.type===`bool`?this.gui.add(e.target,e.key).name(e.label).onChange(()=>e.onChange?.()):this.gui.add(e.target,e.key,e.min,e.max,e.step).name(e.label).onChange(()=>e.onChange?.())}},tn=`modulepreload`,nn=function(e){return`/play/house/`+e},rn={},an={},on=function(e){return e.pathname.endsWith(`.css`)},sn=function(e,t,n){if(t in e)return e[t];let r=n();if(!r){e[t]=void 0;return}let i=r.then(()=>{e[t]=void 0},n=>{throw delete e[t],n});return e[t]=i,i},cn=function(e,t,n){let r=Promise.resolve();if(t&&t.length>0){let e,i=document.querySelector(`meta[property=csp-nonce]`),a=i?.nonce||i?.getAttribute(`nonce`);function o(e){return Promise.all(e.map(e=>Promise.resolve(e).then(e=>({status:`fulfilled`,value:e}),e=>({status:`rejected`,reason:e}))))}function s(e){return import.meta.resolve?new URL(import.meta.resolve(e)):new URL(e,import.meta.url)}r=o(t.map(t=>{t=nn(t,n);let r=s(t),i=on(r);return sn(rn,r.href,()=>{if(e===void 0){e={all:new Set,styles:new Set};let t=document.getElementsByTagName(`link`);for(let n=t.length-1;n>=0;n--){let r=t[n];e.all.add(r.href),r.rel===`stylesheet`&&e.styles.add(r.href)}}let t=i?e.styles:e.all,n=i?an[r.href]:void 0;if(!n&&t.has(r.href))return;let o=document.createElement(`link`);if(o.rel=i?`stylesheet`:tn,i||(o.as=`script`),o.crossOrigin=``,o.href=r.href,a&&o.setAttribute(`nonce`,a),n&&delete an[r.href],n?.isConnected?n.replaceWith(o):document.head.appendChild(o),i)return new Promise((e,t)=>{let n=i=>{o.removeEventListener(`load`,n),o.removeEventListener(`error`,n),i.type===`error`?(an[r.href]=o,t(Error(`Unable to preload CSS for ${r}`))):e(i)};o.addEventListener(`load`,n),o.addEventListener(`error`,n)})})}).filter(e=>e!==void 0))}function i(e){let t=new Event(`vite:preloadError`,{cancelable:!0});if(t.payload=e,window.dispatchEvent(t),!t.defaultPrevented)throw e}return r.then(t=>{for(let e of t||[])e.status===`rejected`&&i(e.reason);return e().catch(i)})},ln=new class{constructor(e){this.container=e,P.reset(),this.renderer=new te({antialias:!0,powerPreference:`high-performance`}),this.renderer.outputColorSpace=se,this.renderer.toneMapping=0,this.renderer.info.autoReset=!1,e.appendChild(this.renderer.domElement),this.scene=new C,this.rig=new je,this.intro={pending:!1,ready:!1,t:0},this.post=new Ct(this.renderer),this.styles=new Qt({scene:this.scene,renderer:this.renderer,camera:this.rig.camera,post:this.post});let t=S.TILES_X*S.TILE_SIZE/2,n=S.TILES_Z*S.TILE_SIZE/2,r=R(-t,-n,k),i=R(t,n,k);this.nav=new vt({minX:r.x,minZ:r.z,maxX:i.x,maxZ:i.z}),this.level=new Ge({scene:this.scene,styles:this.styles,nav:this.nav}),this.level.build(),this.house=new ft({scene:this.scene,styles:this.styles,nav:this.nav}),this.house.build(),this.player=new xt({scene:this.scene,styles:this.styles,nav:this.nav,loadAssets:()=>this.getAssets(),onModelReady:()=>{this.styles.precompileAll(),this.intro.ready=!0}}),this.input=new Ne({canvas:this.renderer.domElement,rig:this.rig,styleIds:this.styles.styles.map(e=>e.id)}),this.debug=new $t(document.body,{hidden:re}),this.stylePanel=new en(document.body,this.styles.styles,{collapsed:re}),this.animPanel=new ve(this.player,{onOpen:()=>this.stylePanel.setHidden(!0),onClose:()=>this.stylePanel.setHidden(!1)}),A.on(M.ANIM_PANEL_TOGGLE,()=>this.animPanel.toggle()),this.#n(),this.#r(),this.adaptive=new Pe(()=>this.#t()),A.on(M.STYLE_CHANGED,()=>this.adaptive.reset()),A.on(M.CAMERA_RECENTER,()=>this.rig.resumeFollow()),A.on(M.INPUT_CLICK_GROUND,()=>this.rig.resumeFollow()),A.on(M.CAMERA_BEHIND_TOGGLE,()=>this.rig.toggleBehind(this.player)),A.on(M.CAMERA_RESET_VIEW,()=>this.rig.resetView()),A.on(M.CAMERA_ROTATE_STEP,({sign:e})=>this.rig.rotateStep(e)),this.rig.centerOn(this.player.position);let a=window.matchMedia?.(`(prefers-reduced-motion: reduce)`).matches;D.INTRO_FLYOUT&&!a&&(this.rig.enterBehind(this.player,{instant:!0}),this.intro.pending=!0),this.#t(),window.addEventListener(`resize`,()=>this.#t()),window.visualViewport?.addEventListener(`resize`,()=>this.#t()),this.styles.setStyle(this.styles.savedStyleId()),this.styles.precompileAll(),this.timer=new fe,this.timer.connect(document),this.renderer.setAnimationLoop(e=>this.#e(e))}async getAssets(){if(!this.assets){let{AssetLoader:e}=await cn(async()=>{let{AssetLoader:e}=await import(`./AssetLoader-D5Vnzp7J.js`).then(e=>e.n);return{AssetLoader:e}},__vite__mapDeps([0,1,2]));this.assets=new e(this.renderer)}return this.assets}#e(e){this.timer.update(e);let t=Math.min(this.timer.getDelta(),.1),n=this.timer.getElapsed();Q.uTime.value=n,this.input.update(t),this.player.update(t,n,this.styles.current.animateOnTwos),this.intro.pending&&this.intro.ready&&(this.intro.t+=t)>D.INTRO_HOLD_SECONDS&&(this.intro.pending=!1,this.rig.exitBehind()),this.rig.tick(t,this.player),this.house.update(t,this.player.position,this.rig.view),this.renderer.info.reset(),this.post.render(this.scene,this.rig.camera),this.debug.update(t,performance.now(),this.renderer.info,this.post.screenDpr),this.adaptive.update(t)}#t(){let e=this.container.clientWidth||window.innerWidth,t=this.container.clientHeight||window.innerHeight;this.post.setSize(e,t,this.adaptive?this.adaptive.pixelRatio():window.devicePixelRatio),this.rig.setViewport(e,t)}#n(){let e=document.createElement(`div`);e.className=`panel help`,e.innerHTML="<b>Click</b> move · <b>Drag</b>/<b>WASD</b> pan · <b>Right-drag</b>/<b>Q E</b>/<b>twist</b> orbit · <b>Z X</b> tilt · <b>C</b> behind · <b>R</b> reset angle · <b>Wheel</b>/<b>pinch</b> zoom · <b>F</b> follow · <b>1-5</b> style · <b>H</b>/<b>B</b> hair/beard · <b>O</b> outfit · <b>N</b> animation · <b>`</b> stats",document.body.appendChild(e)}#r(){let e=document.createElement(`div`);e.className=`panel actions`;let t=[[`⟲`,`Orbit left (Q)`,()=>A.emit(M.CAMERA_ROTATE_STEP,{sign:-1})],[`⟳`,`Orbit right (E)`,()=>A.emit(M.CAMERA_ROTATE_STEP,{sign:1})],[`Behind`,`Behind the character / back out (C)`,()=>A.emit(M.CAMERA_BEHIND_TOGGLE)],[`Follow`,`Follow the character (F)`,()=>A.emit(M.CAMERA_RECENTER)],[`Stats`,"Toggle stats (`)",()=>this.debug.toggle()],[`Tweak`,`Show style controls`,()=>(this.animPanel.close(),this.stylePanel.toggleControls())],[`Anim`,`Animation tuner (N)`,()=>this.animPanel.toggle()],[`Model`,`Character viewer: the model alone, any angle`,()=>location.href=`/play/house/viewer.html`]];for(let[n,r,i]of t){let t=document.createElement(`button`);if(t.textContent=n,t.title=r,t.addEventListener(`click`,i),e.appendChild(t),n===`Follow`){let e=e=>{let n=e!==`free`;t.classList.toggle(`active`,n),t.setAttribute(`aria-pressed`,String(n))};this.rig.onModeChange=e,e(this.rig.mode)}}document.body.appendChild(e)}}(document.getElementById(`app`));window.__game=ln;