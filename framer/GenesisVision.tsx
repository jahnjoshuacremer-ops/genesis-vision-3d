import * as React from "react"
import { motion, useInView, useReducedMotion } from "framer-motion"
import { addPropertyControls, ControlType } from "framer"

const THREE_URL = "https://esm.sh/three@0.170.0"

/**
* Genesis – Vision der Startseite (Framer-Code-Komponente)
* Marke: Genesis Brand Book 2.0 (Glas). Lime nur Hauptaktion, Status „erledigt“, Auslöser.
*
* @framerSupportedLayoutWidth any-prefer-fixed
* @framerSupportedLayoutHeight auto
* @framerIntrinsicWidth 1440
*/

const LIME = "#A8EB4F"
const INK = "#080808"
const ORANGE = "#E8613C"
const EASE = [0.2, 0.7, 0.2, 1]
const C30 = Math.cos(Math.PI / 6)
const MARK = "M146 852C165 854 185 858 204 860C243 863 281 859 320 853C338 850 356 840 374 839C389 839 410 850 425 853C479 864 536 864 590 849C754 803 868 643 854 472C850 425 835 372 804 335C786 314 761 299 735 290C619 245 497 313 406 382C461 284 594 204 706 201C777 200 839 215 902 249C915 257 931 265 941 276C953 290 959 309 965 326C981 370 995 416 997 463C998 495 999 527 995 558C962 821 736 1014 471 999C349 992 231 939 146 852ZM408 9C370 49 334 93 310 144C303 158 298 172 293 186C289 195 287 206 282 214C277 221 269 227 263 233C253 243 244 253 235 263C191 312 161 373 148 438C136 500 142 569 167 627C178 652 200 695 222 711C237 722 269 725 288 725C398 727 473 670 545 594C511 684 425 766 333 795C265 817 201 817 133 794C116 788 98 783 85 772C76 764 70 752 65 741C43 701 25 659 16 614C4 556 -2 505 5 444C29 231 198 49 408 9ZM357 168C364 149 374 134 385 117C410 79 438 44 475 16C481 11 487 4 495 2C509 -2 534 2 549 3C669 12 816 87 885 187C819 162 764 149 692 154C671 155 650 164 629 163C608 162 588 150 566 147C516 140 468 138 418 150C398 154 378 162 357 168Z"

/* ---------- 3D-Viewer für die Tripo-Modelle (three.js) ----------
 Lädt eine GLB-Datei, stellt sie isometrisch ins Studiolicht,
 lässt sie leicht schweben und der Maus folgen. Rendert nur, wenn sichtbar. */
let threeLib = null
function loadThree() {
  if (!threeLib)
    threeLib = Promise.all([
      import(/* @vite-ignore */ THREE_URL),
      import(/* @vite-ignore */ THREE_URL + "/examples/jsm/loaders/GLTFLoader.js"),
      import(/* @vite-ignore */ THREE_URL + "/examples/jsm/environments/RoomEnvironment.js"),
    ]).then(([T, G, R]) => ({ T, GLTFLoader: G.GLTFLoader, RoomEnvironment: R.RoomEnvironment }))
  return threeLib
}

function ModelView({ src, dark = false, yaw = 0, elevation = 30, zoom = 1, sway = 0.14, float = 0.02, className = "", style = {}, onReady }) {
  const host = React.useRef(null)
  const reduce = useReducedMotion()
  const [ready, setReady] = React.useState(false)
  React.useEffect(() => {
    if (!src || !host.current) return
    let alive = true
    let raf = 0
    let cleanup = () => {}
    loadThree().then(({ T, GLTFLoader, RoomEnvironment }) => {
      if (!alive || !host.current) return
      const el = host.current
      const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" })
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
      renderer.outputColorSpace = T.SRGBColorSpace
      renderer.toneMapping = T.ACESFilmicToneMapping
      renderer.toneMappingExposure = dark ? 1.05 : 1.15
      renderer.domElement.style.cssText = "width:100%;height:100%;display:block"
      el.appendChild(renderer.domElement)

      const scene = new T.Scene()
      const pmrem = new T.PMREMGenerator(renderer)
      scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
      const key = new T.DirectionalLight(0xffffff, dark ? 2.2 : 1.6)
      key.position.set(-2, 4, 2.5)
      scene.add(key)
      const rim = new T.DirectionalLight(0xdfe6ec, dark ? 1.4 : 0.6)
      rim.position.set(3, 1.5, -3)
      scene.add(rim)

      // weicher Kontaktschatten
      const sc = document.createElement("canvas")
      sc.width = sc.height = 256
      const g = sc.getContext("2d")
      const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128)
      grd.addColorStop(0, `rgba(0,0,0,${dark ? 0.7 : 0.32})`)
      grd.addColorStop(1, "rgba(0,0,0,0)")
      g.fillStyle = grd
      g.fillRect(0, 0, 256, 256)
      const shadow = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: new T.CanvasTexture(sc), transparent: true, depthWrite: false }))
      shadow.rotation.x = -Math.PI / 2
      scene.add(shadow)

      const camera = new T.PerspectiveCamera(26, 1, 0.01, 100)
      const pivot = new T.Group()
      scene.add(pivot)

      let size = 1
      const frame = { r: 0.6, hy: 0.1 }
      new GLTFLoader().load(src, (gltf) => {
        if (!alive) return
        const m = gltf.scene
        const box = new T.Box3().setFromObject(m)
        const c = box.getCenter(new T.Vector3())
        const s = box.getSize(new T.Vector3())
        size = Math.max(s.x, s.y, s.z)
        m.position.sub(c)
        m.position.y += s.y / 2
        const k = 1 / size
        m.scale.setScalar(k)
        m.position.multiplyScalar(k)
        m.traverse((o) => {
          if (o.isMesh && o.material) {
            o.material.envMapIntensity = dark ? 0.9 : 1.1
            if (o.material.map) o.material.map.anisotropy = 8
          }
        })
        pivot.add(m)
        frame.r = 0.5 * Math.hypot(s.x * k, s.y * k, s.z * k)
        frame.hy = (s.y * k) / 2
        shadow.scale.set(s.x * k * 1.5, s.z * k * 1.5, 1)
        shadow.position.y = 0.001
        setReady(true)
        onReady && onReady()
      })

      const pointer = { x: 0, y: 0, tx: 0, ty: 0 }
      const onMove = (e) => {
        const r = el.getBoundingClientRect()
        pointer.tx = ((e.clientX - r.left) / r.width - 0.5) * 2
        pointer.ty = ((e.clientY - r.top) / r.height - 0.5) * 2
      }
      window.addEventListener("pointermove", onMove, { passive: true })

      const fit = () => {
        const w = el.clientWidth || 1
        const h = el.clientHeight || 1
        renderer.setSize(w, h, false)
        camera.aspect = w / h
        camera.updateProjectionMatrix()
      }
      const ro = new ResizeObserver(fit)
      ro.observe(el)
      fit()

      let visible = true
      const io = new IntersectionObserver((en) => {
        visible = en[0].isIntersecting
        if (visible && !raf) raf = requestAnimationFrame(tick)
      })
      io.observe(el)

      const t0 = performance.now()
      function tick(now) {
        raf = 0
        const t = (now - t0) / 1000
        pointer.x += (pointer.tx - pointer.x) * 0.05
        pointer.y += (pointer.ty - pointer.y) * 0.05
        const intro = reduce ? 1 : Math.min(1, t / 1.4)
        const e = 1 - Math.pow(1 - intro, 3)
        const motion = reduce ? 0 : 1
        pivot.rotation.y = ((Number(yaw) * Math.PI) / 180) + (Math.sin(t * 0.22) * sway + pointer.x * 0.22) * motion
        pivot.position.y = (Math.sin(t * 0.7) * float) * motion - (1 - e) * 0.12
        pivot.scale.setScalar(0.94 + 0.06 * e)
        const el2 = ((Number(elevation) + pointer.y * -4 * motion) * Math.PI) / 180
        const dist = (frame.r / Math.sin((camera.fov * Math.PI) / 360)) * 1.02 / (Number(zoom) || 1) / Math.min(1, camera.aspect * 1.1)
        camera.position.set(Math.cos(el2) * dist * 0.7071, Math.sin(el2) * dist + frame.hy, Math.cos(el2) * dist * 0.7071)
        camera.lookAt(0, frame.hy, 0)
        renderer.render(scene, camera)
        if (alive && visible && !reduce) raf = requestAnimationFrame(tick)
      }
      raf = requestAnimationFrame(tick)

      cleanup = () => {
        cancelAnimationFrame(raf)
        io.disconnect()
        ro.disconnect()
        window.removeEventListener("pointermove", onMove)
        renderer.dispose()
        pmrem.dispose()
        renderer.domElement.remove()
      }
    })
    return () => {
      alive = false
      cleanup()
    }
  }, [src, dark, yaw, elevation, zoom])
  return (
    <div ref={host} className={className} style={{ position: "relative", opacity: ready ? 1 : 0, transition: "opacity .6s cubic-bezier(.2,.7,.2,1)", ...style }} />
  )
}

/* ---------- Isometrie ---------- */
function makeIso(s, ox, oy) {
  const p = (x, y, z = 0) => [ox + (x - y) * C30 * s, oy + (x + y) * 0.5 * s - z * s]
  const f = (n) => n.toFixed(1)
  const pts = (arr) => arr.map((a) => p(a[0], a[1], a[2]).map(f).join(",")).join(" ")
  const d = (arr) => arr.map((a, i) => (i ? "L" : "M") + p(a[0], a[1], a[2]).map(f).join(" ")).join(" ")
  const box = (x, y, z, w, dp, h) => ({
    top: pts([[x, y, z + h], [x + w, y, z + h], [x + w, y + dp, z + h], [x, y + dp, z + h]]),
    left: pts([[x, y + dp, z + h], [x + w, y + dp, z + h], [x + w, y + dp, z], [x, y + dp, z]]),
    right: pts([[x + w, y, z + h], [x + w, y + dp, z + h], [x + w, y + dp, z], [x + w, y, z]]),
  })
  // Ebene in Höhe z: 40 Einheiten = 1 Raster-Einheit
  const plane = (x, y, z) => {
    const o = p(x, y, z)
    const k = s / 40
    return `matrix(${(C30 * k).toFixed(4)} ${(0.5 * k).toFixed(4)} ${(-C30 * k).toFixed(4)} ${(0.5 * k).toFixed(4)} ${f(o[0])} ${f(o[1])})`
  }
  return { p, pts, d, box, plane, s }
}

function useOn(amount = 0.3) {
  const ref = React.useRef(null)
  const inView = useInView(ref, { once: true, amount })
  const reduce = useReducedMotion()
  return [ref, inView || !!reduce, !!reduce]
}

/* ---------- Text, der Zeichen für Zeichen aus der Unschärfe kommt ---------- */
function Reveal({ text, delay = 0, on = true, className = "" }) {
  const reduce = useReducedMotion()
  const words = text.split(" ")
  let i = 0
  return (
    <span className={className}>
      {words.map((w, wi) => (
        <React.Fragment key={wi}>
          <span style={{ display: "inline-block", whiteSpace: "nowrap" }}>
            {Array.from(w).map((c, ci) => {
              const k = i++
              return (
                <motion.span
                  key={ci}
                  style={{ display: "inline-block" }}
                  initial={reduce ? false : { opacity: 0, filter: "blur(12px)", y: "0.12em" }}
                  animate={on ? { opacity: 1, filter: "blur(0px)", y: 0 } : undefined}
                  transition={{ duration: 0.5, delay: delay + k * 0.028, ease: EASE }}
                >
                  {c}
                </motion.span>
              )
            })}
          </span>
          {wi < words.length - 1 ? " " : null}
        </React.Fragment>
      ))}
    </span>
  )
}

function Up({ children, on, d = 0, className = "", style = {} }) {
  const reduce = useReducedMotion()
  return (
    <motion.div
      className={className}
      style={style}
      initial={reduce ? false : { opacity: 0, y: 18 }}
      animate={on ? { opacity: 1, y: 0 } : undefined}
      transition={{ duration: 0.4, delay: d, ease: EASE }}
    >
      {children}
    </motion.div>
  )
}

/* Fläche, deren Kante sich zeichnet und die sich danach füllt */
function F({ pts, fill, stroke = "rgba(8,8,8,.5)", on, d = 0, sw = 1, dash }) {
  const reduce = useReducedMotion()
  return (
    <motion.polygon
      points={pts}
      fill={fill}
      stroke={stroke}
      strokeWidth={sw}
      strokeLinejoin="round"
      strokeDasharray={dash}
      initial={reduce ? false : { pathLength: 0, fillOpacity: 0 }}
      animate={on ? { pathLength: 1, fillOpacity: 1 } : undefined}
      transition={{ pathLength: { duration: 1, delay: d, ease: EASE }, fillOpacity: { duration: 0.4, delay: d + 0.5 } }}
    />
  )
}

function L({ d: path, on, dl = 0, stroke = "rgba(8,8,8,.5)", sw = 1, dur = 0.9 }) {
  const reduce = useReducedMotion()
  return (
    <motion.path
      d={path}
      fill="none"
      stroke={stroke}
      strokeWidth={sw}
      strokeLinecap="round"
      strokeLinejoin="round"
      initial={reduce ? false : { pathLength: 0 }}
      animate={on ? { pathLength: 1 } : undefined}
      transition={{ duration: dur, delay: dl, ease: EASE }}
    />
  )
}

function LBox({ I, x, y, z, w, d, h, on, dl = 0, top = "#FFFFFF", left = "#EEF0F2", right = "#E2E5E8" }) {
  const b = I.box(x, y, z, w, d, h)
  return (
    <g>
      <F pts={b.left} fill={left} on={on} d={dl} />
      <F pts={b.right} fill={right} on={on} d={dl} />
      <F pts={b.top} fill={top} on={on} d={dl} />
    </g>
  )
}

/* Grauer Fleck mit Punktraster auf einer Oberseite */
function Spot({ I, x, y, z, on, dl = 0, r = 16 }) {
  const reduce = useReducedMotion()
  const dots = []
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) dots.push(<circle key={a + "" + b} cx={a * 7} cy={b * 7} r={2.4} fill={INK} />)
  return (
    <motion.g
      transform={I.plane(x, y, z)}
      initial={reduce ? false : { opacity: 0 }}
      animate={on ? { opacity: 1 } : undefined}
      transition={{ duration: 0.4, delay: dl }}
    >
      <circle r={r} fill="#C7CCD1" opacity={0.8} />
      <g opacity={0.75}>{dots}</g>
    </motion.g>
  )
}

/* ---------- Hero-Szene: Satz oben, Workflow unten ---------- */
function legsFrames(I, legs, z, start, speed = 52, pause = 0.5) {
  const fr = []
  let t = start
  const ends = []
  const starts = []
  const p0 = I.p(legs[0][0][0], legs[0][0][1], z)
  if (start > 0) fr.push({ p: p0, o: 0, t: 0 })
  legs.forEach((leg) => {
    const P = leg.map((q) => I.p(q[0], q[1], z))
    starts.push(t)
    fr.push({ p: P[0], o: 0, t })
    t += 0.08
    fr.push({ p: P[0], o: 1, t })
    for (let k = 1; k < P.length; k++) {
      t += Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]) / speed
      fr.push({ p: P[k], o: 1, t })
    }
    t += 0.08
    fr.push({ p: P[P.length - 1], o: 0, t })
    ends.push(t)
    t += pause
  })
  return { fr, ends, starts, end: t }
}
function toAnim(fr, cycle) {
  const all = fr.slice()
  all.push({ p: all[all.length - 1].p, o: 0, t: cycle })
  return {
    cx: all.map((q) => q.p[0]),
    cy: all.map((q) => q.p[1]),
    opacity: all.map((q) => q.o),
    times: all.map((q) => q.t / cycle),
  }
}

function HeroScene() {
  const reduce = useReducedMotion()
  const I = React.useMemo(() => makeIso(44, 330, 178), [])
  const Z = 0.6
  const ZP = 4.4
  const BH = 0.55
  const steps = [
    { x: 1.6, y: 3.5, label: "FORMULAR" },
    { x: 4.4, y: 3.5, label: "EINORDNEN" },
    { x: 7.0, y: 3.5, label: "TEAM?" },
    { x: 9.6, y: 1.8, label: "VERTRIEB" },
    { x: 9.6, y: 5.2, label: "TICKET" },
  ]
  const legs = [
    [[2.3, 3.5], [3.7, 3.5]],
    [[5.1, 3.5], [6.3, 3.5]],
    [[7.7, 3.5], [8.3, 3.5], [8.3, 1.8], [8.9, 1.8]],
  ]
  const branch = [[[7.7, 3.5], [8.3, 3.5], [8.3, 5.2], [8.9, 5.2]]]
  const M = legsFrames(I, legs, Z, 0.45)
  const B = legsFrames(I, branch, Z, M.starts[2] + 0.35)
  const cycle = Math.max(M.end, B.end) + 1.8
  const dotA = toAnim(M.fr, cycle)
  const dotB = toAnim(B.fr, cycle)
  const arrive = [0.12, M.ends[0], M.ends[1], M.ends[2], B.ends[0]]
  const LOOP = 2.6

  // Bodenraster
  const grid = []
  for (let i = -3; i <= 14; i++) grid.push(I.d([[i, -3, 0], [i, 10, 0]]))
  for (let j = -3; j <= 10; j++) grid.push(I.d([[-3, j, 0], [14, j, 0]]))
  const slab = I.box(0, 0, 0, 11, 7, Z)
  const slabGrid = []
  for (let i = 1; i < 11; i++) slabGrid.push(I.d([[i, 0, Z], [i, 7, Z]]))
  for (let j = 1; j < 7; j++) slabGrid.push(I.d([[0, j, Z], [11, j, Z]]))
  const wire = (dz) => I.pts([[0.6, 0.9, dz], [10.4, 0.9, dz], [10.4, 6.1, dz], [0.6, 6.1, dz]])
  const draftLine = I.d([[2.3, 3.5, ZP], [3.7, 3.5, ZP]]) + " " + I.d([[5.1, 3.5, ZP], [6.3, 3.5, ZP]]) + " " + I.d([[7.7, 3.5, ZP], [8.3, 3.5, ZP], [8.3, 1.8, ZP], [8.9, 1.8, ZP]]) + " " + I.d([[8.3, 3.5, ZP], [8.3, 5.2, ZP], [8.9, 5.2, ZP]])
  const conn = [
    I.d([[2.3, 3.5, Z], [3.7, 3.5, Z]]),
    I.d([[5.1, 3.5, Z], [6.3, 3.5, Z]]),
    I.d([[7.7, 3.5, Z], [8.3, 3.5, Z], [8.3, 1.8, Z], [8.9, 1.8, Z]]),
    I.d([[8.3, 3.5, Z], [8.3, 5.2, Z], [8.9, 5.2, Z]]),
  ]
  const intro = (d, extra = {}) => ({
    initial: reduce ? false : { opacity: 0, ...extra },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.6, delay: d, ease: EASE },
  })

  return (
    <svg viewBox="0 0 820 640" width="100%" height="100%" style={{ display: "block", overflow: "visible" }} aria-hidden="true">
      <defs>
        <radialGradient id="gvFade" cx="48%" cy="58%" r="55%">
          <stop offset="0" stopColor="#fff" stopOpacity="1" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <mask id="gvMask">
          <rect x="-200" y="-100" width="1200" height="900" fill="url(#gvFade)" />
        </mask>
        <linearGradient id="gvTop" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".17" />
          <stop offset="1" stopColor="#fff" stopOpacity=".04" />
        </linearGradient>
        <filter id="gvBlur" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="28" />
        </filter>
      </defs>

      {/* Boden */}
      <motion.g mask="url(#gvMask)" {...intro(0)}>
        {grid.map((g, i) => (
          <path key={i} d={g} stroke="rgba(255,255,255,.05)" strokeWidth="1" fill="none" />
        ))}
        <polygon points={I.pts([[-1.3, -1.3, 0], [12.3, -1.3, 0], [12.3, 8.3, 0], [-1.3, 8.3, 0]])} fill="none" stroke="rgba(255,255,255,.16)" />
        <text transform={I.plane(-0.9, 9.0, 0)} fontSize="13" fill="rgba(255,255,255,.34)" fontFamily="JetBrains Mono, monospace" letterSpacing="2">
          ARBEITSFLÄCHE · GEHOSTET IN DER EU
        </text>
        <text transform={I.plane(12.6, -0.6, 0)} fontSize="13" fill="rgba(255,255,255,.28)" fontFamily="JetBrains Mono, monospace" letterSpacing="2">
          2.600+ APPS
        </text>
      </motion.g>

      {/* Schatten + Platte */}
      <motion.g {...intro(0.2, { y: 30 })}>
        <ellipse cx={I.p(5.5, 3.5)[0]} cy={I.p(5.5, 3.5)[1] + 30} rx="330" ry="150" fill="#000" opacity=".55" filter="url(#gvBlur)" />
        <polygon points={slab.left} fill="rgba(255,255,255,.07)" stroke="rgba(255,255,255,.22)" />
        <polygon points={slab.right} fill="rgba(255,255,255,.035)" stroke="rgba(255,255,255,.18)" />
        <polygon points={slab.top} fill="url(#gvTop)" stroke="rgba(255,255,255,.42)" />
        {slabGrid.map((g, i) => (
          <path key={i} d={g} stroke="rgba(255,255,255,.06)" fill="none" />
        ))}
        {[[0, 0], [11, 0], [11, 7], [0, 7]].map((c, i) => {
          const q = I.p(c[0], c[1], Z)
          return <circle key={i} cx={q[0]} cy={q[1]} r="2.2" fill="#fff" />
        })}
      </motion.g>

      {/* Verbindungen */}
      {conn.map((c, i) => (
        <motion.path
          key={i}
          d={c}
          fill="none"
          stroke="rgba(255,255,255,.55)"
          strokeWidth="1.4"
          strokeLinejoin="round"
          initial={reduce ? false : { pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.7, delay: 1.7 + i * 0.15, ease: EASE }}
        />
      ))}

      {/* Fallende Linien vom Entwurf zu den Schritten */}
      <motion.g {...intro(1.2)}>
        {steps.map((st, i) => (
          <path key={i} className="gv-drop" d={I.d([[st.x, st.y, ZP], [st.x, st.y, Z + 0.3]])} stroke="rgba(255,255,255,.28)" strokeDasharray="3 5" fill="none" />
        ))}
      </motion.g>

      {/* Schritte */}
      {steps.map((st, i) => {
        const b = I.box(st.x - 0.7, st.y - 0.7, Z, 1.4, 1.4, BH)
        const dots = []
        if (i > 0) for (let a = 0; a < 3; a++) for (let c = 0; c < 3; c++) dots.push(<circle key={a * 3 + c} cx={8 + a * 12} cy={8 + c * 12} r="1.7" fill="rgba(255,255,255,.8)" />)
        return (
          <motion.g key={i} {...intro(1.0 + i * 0.12, { y: -26 })}>
            <polygon points={b.left} fill="rgba(255,255,255,.10)" stroke="rgba(255,255,255,.3)" />
            <polygon points={b.right} fill="rgba(255,255,255,.05)" stroke="rgba(255,255,255,.26)" />
            <polygon points={b.top} fill="rgba(30,34,38,.92)" stroke="rgba(255,255,255,.7)" />
            <polygon points={b.top} fill="rgba(255,255,255,.1)" />
            {i === 0 ? (
              <g transform={I.plane(st.x - 0.36, st.y - 0.36, Z + BH)}>
                <rect width="29" height="29" rx="7" fill={LIME} />
                <path d="M16.5 5.5 L8.5 16 H14 L12.5 23.5 L20.5 13 H15 Z" fill={INK} />
              </g>
            ) : (
              <g transform={I.plane(st.x - 0.5, st.y - 0.5, Z + BH)}>{dots}</g>
            )}
            <text transform={I.plane(st.x - 0.7, st.y + 1.15, Z)} fontSize="10.5" fill="rgba(255,255,255,.55)" fontFamily="JetBrains Mono, monospace" letterSpacing="1.5">
              {st.label}
            </text>
          </motion.g>
        )
      })}

      {/* Datenpunkte */}
      {!reduce && (
        <>
          <motion.circle r="4.2" fill={LIME} initial={{ opacity: 0, cx: dotA.cx[0], cy: dotA.cy[0] }} animate={{ cx: dotA.cx, cy: dotA.cy, opacity: dotA.opacity }} transition={{ duration: cycle, times: dotA.times, ease: "linear", repeat: Infinity, delay: LOOP }} />
          <motion.circle r="4.2" fill={LIME} initial={{ opacity: 0, cx: dotB.cx[0], cy: dotB.cy[0] }} animate={{ cx: dotB.cx, cy: dotB.cy, opacity: dotB.opacity }} transition={{ duration: cycle, times: dotB.times, ease: "linear", repeat: Infinity, delay: LOOP }} />
        </>
      )}

      {/* Erledigt-Haken */}
      {steps.map((st, i) => {
        const q = I.p(st.x + 0.7, st.y - 0.7, Z + BH)
        const a = arrive[i] / cycle
        const a2 = (arrive[i] + 0.18) / cycle
        return (
          <motion.g
            key={i}
            transform={`translate(${(q[0] + 2).toFixed(1)} ${(q[1] - 12).toFixed(1)})`}
            initial={{ opacity: reduce ? 1 : 0 }}
            animate={reduce ? undefined : { opacity: [0, 0, 1, 1, 0] }}
            transition={{ duration: cycle, times: [0, a, a2, (cycle - 0.45) / cycle, 1], repeat: Infinity, delay: LOOP, ease: "linear" }}
          >
            <circle r="8.5" fill={LIME} />
            <path d="M-3.6 0.2 L-1 2.8 L3.8 -2.4" stroke={INK} strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </motion.g>
        )
      })}

      {/* KI-Entwurf schwebt darüber */}
      <motion.g {...intro(0.7)}>
        <motion.g animate={reduce ? undefined : { y: [0, -7, 0] }} transition={{ duration: 9, repeat: Infinity, ease: "easeInOut" }}>
          <polygon points={wire(ZP)} fill="rgba(255,255,255,.035)" stroke="rgba(255,255,255,.5)" />
          {[[0.6, 0.9], [10.4, 0.9], [10.4, 6.1], [0.6, 6.1]].map((c, i) => {
            const q = I.p(c[0], c[1], ZP)
            return <circle key={i} cx={q[0]} cy={q[1]} r="2" fill="#fff" />
          })}
          {steps.map((st, i) => (
            <polygon key={i} points={I.pts([[st.x - 0.7, st.y - 0.7, ZP], [st.x + 0.7, st.y - 0.7, ZP], [st.x + 0.7, st.y + 0.7, ZP], [st.x - 0.7, st.y + 0.7, ZP]])} fill="none" stroke="rgba(255,255,255,.38)" strokeDasharray="3 4" />
          ))}
          <text transform={I.plane(0.95, 1.55, ZP)} fontSize="12" fill="rgba(255,255,255,.8)" fontFamily="JetBrains Mono, monospace" letterSpacing="2.4">
            KI-ENTWURF
          </text>
          <text transform={I.plane(3.2, 1.55, ZP)} fontSize="10.5" fill="rgba(255,255,255,.45)" fontFamily="JetBrains Mono, monospace" letterSpacing="1.6">
            · AUS IHREM SATZ
          </text>
        </motion.g>
      </motion.g>
    </svg>
  )
}

/* ---------- Illustrationen für „So arbeitet Genesis“ ---------- */
function Ill1({ on }) {
  const I = makeIso(17, 112, 112)
  const blocks = [[0.4, 0.5], [2.4, 1.4], [4.3, 2.3]]
  return (
    <svg viewBox="0 0 240 220">
      {blocks.map((b, i) => (
        <LBox key={i} I={I} x={b[0]} y={b[1]} z={0} w={1.3} d={1.3} h={0.8} on={on} dl={0.5 + i * 0.12} />
      ))}
      <Spot I={I} x={4.95} y={2.95} z={0.8} on={on} dl={1.4} r={13} />
      {on &&
        blocks.map((b, i) => (
          <path key={i} className="gv-drop" d={I.d([[b[0] + 0.65, b[1] + 0.65, 5.2], [b[0] + 0.65, b[1] + 0.65, 0.8]])} stroke="rgba(8,8,8,.35)" strokeDasharray="2 4" fill="none" />
        ))}
      <F pts={I.pts([[0, 0, 5.2], [6, 0, 5.2], [6, 4, 5.2], [0, 4, 5.2]])} fill="rgba(255,255,255,.72)" on={on} d={0} />
      <L d={I.d([[0.7, 0.9, 5.2], [5.2, 0.9, 5.2]])} on={on} dl={0.6} stroke="rgba(8,8,8,.32)" sw={2.4} />
      <L d={I.d([[0.7, 1.8, 5.2], [4.4, 1.8, 5.2]])} on={on} dl={0.75} stroke="rgba(8,8,8,.32)" sw={2.4} />
      <L d={I.d([[0.7, 2.7, 5.2], [3.0, 2.7, 5.2]])} on={on} dl={0.9} stroke="rgba(8,8,8,.32)" sw={2.4} />
    </svg>
  )
}

function Ill2({ on }) {
  const I = makeIso(17, 92, 86)
  const path = I.d([[1.6, 0.8, 3.35], [3.8, 0.8, 3.35], [3.8, 0.8, 2.2]]) + " " + I.d([[3.8, 1.6, 1.85], [3.8, 4.3, 1.85], [3.8, 4.3, 0.7]])
  const run = I.d([[0.8, 0.8, 3.7], [1.6, 0.8, 3.35], [3.8, 0.8, 3.35], [3.8, 0.8, 2.2], [3.8, 1.6, 1.85], [3.8, 4.3, 1.85], [3.8, 4.3, 0.7]])
  return (
    <svg viewBox="0 0 240 220">
      <LBox I={I} x={0} y={0} z={3} w={1.6} d={1.6} h={0.7} on={on} dl={0.2} />
      <LBox I={I} x={3} y={0} z={1.5} w={1.6} d={1.6} h={0.7} on={on} dl={0.35} />
      <L d={path} on={on} dl={0.9} stroke="rgba(8,8,8,.6)" sw={1.2} />
      <LBox I={I} x={3} y={3.5} z={0} w={1.6} d={1.6} h={0.7} on={on} dl={0.5} />
      <Spot I={I} x={3.8} y={4.3} z={0.7} on={on} dl={1.3} r={14} />
      <F pts={I.pts([[-0.5, 2.6, 0], [2.2, 2.6, 0], [2.2, 5.6, 0], [-0.5, 5.6, 0]])} fill="rgba(8,8,8,.04)" stroke="rgba(8,8,8,.22)" on={on} d={0.1} dash="2 3" />
      {on && (
        <circle r="3" fill={INK}>
          <animateMotion dur="3.2s" repeatCount="indefinite" path={run} />
        </circle>
      )}
    </svg>
  )
}

function Ill3({ on }) {
  const I = makeIso(17, 120, 104)
  const reduce = useReducedMotion()
  const cubes = []
  for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) cubes.push([a * 1.0, b * 1.0])
  return (
    <svg viewBox="0 0 240 220">
      <LBox I={I} x={-0.3} y={-0.3} z={0} w={4} d={4} h={1.5} on={on} dl={0.2} />
      <Spot I={I} x={1.7} y={1.7} z={1.5} on={on} dl={1.2} r={20} />
      {cubes.map((c, i) => (
        <LBox key={i} I={I} x={c[0]} y={c[1]} z={4.2} w={0.55} d={0.55} h={0.4} on={on} dl={0.5 + i * 0.03} />
      ))}
      {on && !reduce &&
        [0, 1, 2].map((k) => (
          <motion.g key={k} initial={{ y: 0, opacity: 0 }} animate={{ y: [0, 0, 44], opacity: [0, 1, 0] }} transition={{ duration: 2.4, times: [0, 0.25, 1], repeat: Infinity, delay: 1.4 + k * 0.8, ease: "easeIn" }}>
            <LBox I={I} x={1.45} y={1.45} z={3.2} w={0.5} d={0.5} h={0.35} on={on} dl={0} />
          </motion.g>
        ))}
    </svg>
  )
}

function Ill4({ on }) {
  const I = makeIso(17, 120, 84)
  const reduce = useReducedMotion()
  const c = I.p(2, 2, 1.4)
  const rx = 98
  const ry = 36
  const ell = `M${c[0] - rx} ${c[1]} a${rx} ${ry} 0 1 0 ${2 * rx} 0 a${rx} ${ry} 0 1 0 ${-2 * rx} 0`
  return (
    <svg viewBox="0 0 240 220">
      <motion.path d={ell} fill="none" stroke="rgba(8,8,8,.28)" strokeDasharray="2 4" initial={reduce ? false : { opacity: 0 }} animate={on ? { opacity: 1 } : undefined} transition={{ delay: 1.2, duration: 0.4 }} />
      <LBox I={I} x={0} y={0} z={0} w={4} d={4} h={0.9} on={on} dl={0.2} />
      <L d={I.d([[2, 2, 0.9], [2, 2, 2.2]])} on={on} dl={0.8} stroke="rgba(8,8,8,.3)" />
      <motion.g animate={on && !reduce ? { y: [0, -4, 0] } : undefined} transition={{ duration: 9, repeat: Infinity, ease: "easeInOut" }}>
        <LBox I={I} x={1} y={1} z={2.2} w={2} d={2} h={0.5} on={on} dl={0.4} />
        <Spot I={I} x={2} y={2} z={2.7} on={on} dl={1.3} r={11} />
        <LBox I={I} x={1} y={1} z={3.6} w={2} d={2} h={0.5} on={on} dl={0.55} />
        <Spot I={I} x={2} y={2} z={4.1} on={on} dl={1.4} r={11} />
      </motion.g>
      {on &&
        [0, 1].map((k) => (
          <circle key={k} r="3" fill={INK}>
            <animateMotion dur="7s" begin={`${k * 3.5}s`} repeatCount="indefinite" path={ell} />
          </circle>
        ))}
    </svg>
  )
}

/* ---------- Diagramme ---------- */
function Heat({ on }) {
  const reduce = useReducedMotion()
  const cols = 30
  const rows = 7
  const cells = []
  const shades = [0.06, 0.14, 0.28, 0.5, 0.82]
  for (let c = 0; c < cols; c++)
    for (let r = 0; r < rows; r++) {
      const v = ((Math.sin(c * 1.7 + r * 2.3) + 1) / 2) * 0.55 + (r < 5 ? 0.3 : 0.02) + (c / cols) * 0.2
      const b = Math.max(0, Math.min(4, Math.floor(v * 4.2)))
      cells.push(
        <rect
          key={c + "-" + r}
          x={26 + c * 11}
          y={4 + r * 11}
          width="8"
          height="8"
          rx="2"
          fill={INK}
          style={{ opacity: on || reduce ? shades[b] : 0, transition: `opacity .4s ease ${reduce ? 0 : c * 30}ms` }}
        />
      )
    }
  const lab = { fontFamily: "JetBrains Mono, monospace", fontSize: 8.5, fill: "#8C8C8C" }
  return (
    <svg viewBox="0 0 360 100" width="100%">
      <text x="0" y="12" {...lab}>Mo</text>
      <text x="0" y="34" {...lab}>Mi</text>
      <text x="0" y="56" {...lab}>Fr</text>
      <text x="0" y="78" {...lab}>So</text>
      {cells}
      <text x="26" y="97" {...lab}>Jun</text>
      <text x="114" y="97" {...lab}>Aug</text>
      <text x="202" y="97" {...lab}>Okt</text>
      <text x="300" y="97" {...lab}>Nov</text>
    </svg>
  )
}

function Stream({ on }) {
  const reduce = useReducedMotion()
  const xs = [8, 128, 248, 368]
  const v = [1000, 130, 22, 4]
  const mid = 70
  const h = v.map((n) => 58 * Math.sqrt(n / 1000) + 2)
  const layer = (k) => {
    let d = `M${xs[0]} ${mid - h[0] * k}`
    for (let i = 0; i < 3; i++) d += ` C${xs[i] + 60} ${mid - h[i] * k} ${xs[i + 1] - 60} ${mid - h[i + 1] * k} ${xs[i + 1]} ${mid - h[i + 1] * k}`
    d += ` L${xs[3]} ${mid + h[3] * k}`
    for (let i = 3; i > 0; i--) d += ` C${xs[i] - 60} ${mid + h[i] * k} ${xs[i - 1] + 60} ${mid + h[i - 1] * k} ${xs[i - 1]} ${mid + h[i - 1] * k}`
    return d + " Z"
  }
  const pills = ["13 %", "2,2 %", "0,4 %"]
  const labels = ["Eingang", "Nach KI-Schritt", "Nach Logik", "Für Menschen"]
  return (
    <svg viewBox="0 0 380 160" width="100%">
      <motion.g initial={reduce ? false : { clipPath: "inset(0 100% 0 0)" }} animate={on ? { clipPath: "inset(0 0% 0 0)" } : undefined} transition={{ duration: 1.4, ease: EASE, delay: 0.3 }}>
        <path d={layer(1)} fill={INK} opacity=".1" />
        <path d={layer(0.68)} fill={INK} opacity=".16" />
        <path d={layer(0.36)} fill={INK} opacity=".3" />
      </motion.g>
      {xs.slice(1).map((x, i) => (
        <g key={i}>
          <line x1={x} x2={x} y1="6" y2="134" stroke="#fff" strokeWidth="1.5" />
          <motion.g initial={reduce ? false : { opacity: 0, scale: 0.8 }} animate={on ? { opacity: 1, scale: 1 } : undefined} transition={{ delay: 0.6 + i * 0.25, duration: 0.24 }} style={{ transformOrigin: `${x}px ${mid}px` }}>
            <rect x={x - 22} y={mid - 10} width="44" height="20" rx="10" fill={INK} />
            <text x={x} y={mid + 3.6} textAnchor="middle" fontFamily="JetBrains Mono, monospace" fontSize="9.5" fill="#fff">
              {pills[i]}
            </text>
          </motion.g>
        </g>
      ))}
      {labels.map((t, i) => (
        <text key={i} x={i === 0 ? xs[0] : xs[i]} y="154" textAnchor={i === 0 ? "start" : i === 3 ? "end" : "middle"} fontFamily="JetBrains Mono, monospace" fontSize="8.5" fill="#8C8C8C">
          {t}
        </text>
      ))}
    </svg>
  )
}

function Arrow({ c = INK }) {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <path d="M3 11 L11 3 M5 3 H11 V9" stroke={c} strokeWidth="1.7" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
function Mark({ size = 40, color = "#fff" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 1000 1000" aria-label="Genesis">
      <path d={MARK} fill={color} fillRule="evenodd" />
    </svg>
  )
}

/* ---------- Stil ---------- */
const CSS = `
.gv{--lime:#A8EB4F;--ink:#080808;background:#0B0D0F;padding:14px;display:flex;flex-direction:column;gap:14px;font-family:Archivo,system-ui,sans-serif;color:rgba(255,255,255,.94);-webkit-font-smoothing:antialiased;width:100%;box-sizing:border-box}
.gv *{box-sizing:border-box}
.gv a{text-decoration:none;color:inherit}
.gv-frame{position:relative;border-radius:36px;overflow:hidden;isolation:isolate}
.gv-dark{background:#0B0D0F;border:1px solid rgba(255,255,255,.11);box-shadow:inset 0 1px 0 rgba(255,255,255,.10)}
.gv-light{background:#E4E6E8;color:#080808;border:1px solid rgba(255,255,255,.85);box-shadow:inset 0 1px 0 #fff}
.gv-ground{position:absolute;inset:0;z-index:-1;overflow:hidden;pointer-events:none}
.gv-ground i{position:absolute;border-radius:50%;filter:blur(80px)}
.gv-ground .st{border-radius:90px;filter:blur(50px);transform:rotate(18deg)}
.gv-in{position:relative;max-width:1240px;margin:0 auto;padding:0 64px}
.gv-mono{font-family:'JetBrains Mono',ui-monospace,monospace;font-size:11px;letter-spacing:.1em;text-transform:uppercase}
.gv-nav{position:relative;height:92px;display:flex;align-items:center;justify-content:space-between;padding:0 30px;z-index:5}
.gv-links{display:flex;gap:30px;font-size:14px;color:rgba(255,255,255,.66)}
.gv-notch{position:absolute;left:50%;top:-1px;transform:translateX(-50%);width:300px;height:92px;background:rgba(255,255,255,.085);border:1px solid rgba(255,255,255,.11);border-top:0;border-radius:0 0 36px 36px;display:grid;place-items:center;box-shadow:inset 0 -1px 0 rgba(255,255,255,.06)}
.gv-btn{height:40px;padding:0 18px;border-radius:999px;border:1px solid rgba(255,255,255,.11);background:rgba(255,255,255,.055);display:inline-flex;align-items:center;font-size:14px;font-weight:500;color:#fff}
.gv-cta{display:inline-flex;align-items:center;gap:14px;height:52px;padding:0 6px 0 22px;border-radius:999px;background:var(--lime);color:var(--ink)!important;font-weight:600;font-size:15px;transition:transform .16s cubic-bezier(.2,.7,.2,1)}
.gv-cta:hover{transform:translateY(-1px)}
.gv-cta b{width:40px;height:40px;border-radius:50%;background:var(--ink);display:grid;place-items:center}
.gv-ghost{height:52px;padding:0 22px;border-radius:999px;border:1px solid rgba(255,255,255,.11);background:rgba(255,255,255,.055);color:#fff;font-weight:500;font-size:15px;display:inline-flex;align-items:center}
.gv-hero{min-height:880px;display:flex;flex-direction:column}
.gv-hero .gv-in{flex:1;display:flex;flex-direction:column;width:100%}
.gv-body{position:relative;flex:1}
.gv-text{position:relative;z-index:2;padding-top:70px;max-width:560px}
.gv-chips{display:flex;gap:8px;flex-wrap:wrap}
.gv-chip{height:28px;padding:0 12px;border-radius:999px;border:1px solid rgba(255,255,255,.11);background:rgba(255,255,255,.055);display:inline-flex;align-items:center;gap:8px;color:rgba(255,255,255,.62)}
.gv-chip i{width:7px;height:7px;border-radius:2px;background:var(--lime);display:inline-block}
.gv-h1{font-size:64px;line-height:1.0;letter-spacing:-.04em;font-weight:500;margin:30px 0 0}
.gv-h1 .g{color:rgba(255,255,255,.48)}
.gv-lead{font-size:17px;line-height:1.55;color:rgba(255,255,255,.64);max-width:470px;margin:26px 0 0}
.gv-acts{display:flex;gap:10px;margin-top:34px;flex-wrap:wrap}
.gv-scene{position:absolute;right:-70px;top:-10px;width:820px;height:640px;z-index:1}
.gv-float{position:absolute;left:71%;top:27%;width:250px;padding:14px 16px;border-radius:18px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);box-shadow:inset 0 1px 0 rgba(255,255,255,.12),0 30px 60px rgba(0,0,0,.35);backdrop-filter:blur(22px) saturate(150%);-webkit-backdrop-filter:blur(22px) saturate(150%)}
.gv-float p{margin:8px 0 0;font-size:13.5px;line-height:1.4;color:rgba(255,255,255,.9)}
.gv-float .gv-mono{color:rgba(255,255,255,.5)}
.gv-ok{display:inline-flex;align-items:center;gap:6px;margin-top:10px;height:22px;padding:0 9px;border-radius:999px;background:var(--lime);color:var(--ink);font-family:'JetBrains Mono',monospace;font-size:10.5px}
.gv-trust{position:relative;z-index:2;padding:40px 0 46px}
.gv-trust .gv-mono{color:rgba(255,255,255,.4)}
.gv-apps{display:flex;gap:40px;flex-wrap:wrap;margin-top:14px;font-weight:600;font-size:20px;letter-spacing:-.02em;color:rgba(255,255,255,.6)}
.gv-sec{padding:120px 0 72px}
.gv-label{color:#5F5F5F}
.gv-h2{font-size:64px;line-height:1.0;letter-spacing:-.04em;font-weight:500;margin:22px 0 0;color:#080808}
.gv-h2 .g{color:#6E747A}
.gv-sub{font-size:17px;line-height:1.55;color:#5F5F5F;max-width:540px;margin:24px 0 0}
.gv-cols{display:grid;grid-template-columns:repeat(4,1fr);margin-top:76px;border-top:1px solid rgba(8,8,8,.08)}
.gv-col{padding:22px 26px 30px;border-left:1px solid rgba(8,8,8,.08)}
.gv-col:first-child{border-left:0;padding-left:0}
.gv-col .gv-mono{color:#8C8C8C}
.gv-col svg{width:100%;height:auto;display:block;margin:14px 0 22px;overflow:visible}
.gv-col h3{font-size:17px;font-weight:600;margin:0 0 8px;letter-spacing:-.01em}
.gv-col p{font-size:14px;line-height:1.55;color:#5F5F5F;margin:0}
.gv-more{display:inline-flex;align-items:center;gap:10px;margin-top:44px;font-weight:500;font-size:15px;color:#080808}
.gv-board{position:relative;margin-top:70px;height:450px}
.gv-card{position:absolute;border-radius:26px;background:rgba(255,255,255,.5);border:1px solid rgba(255,255,255,.85);box-shadow:inset 0 1px 0 #fff,0 30px 60px rgba(40,50,60,.12);backdrop-filter:blur(22px) saturate(160%);-webkit-backdrop-filter:blur(22px) saturate(160%);padding:20px 22px}
.gv-ca{left:0;top:110px;width:380px}
.gv-cb{left:394px;top:110px;width:400px}
.gv-cc{right:0;top:0;width:330px;background:rgba(255,255,255,.75)}
.gv-ch{display:flex;align-items:center;justify-content:space-between;font-size:14px;font-weight:600}
.gv-ch span{display:flex;align-items:center;gap:8px}
.gv-ch em{font-style:normal;font-family:'JetBrains Mono',monospace;font-weight:400;font-size:10.5px;color:#8C8C8C;border:1px solid rgba(8,8,8,.1);border-radius:999px;padding:3px 8px}
.gv-stat{display:flex;gap:36px;margin:16px 0 12px}
.gv-stat b{display:block;font-size:28px;font-weight:500;letter-spacing:-.03em;line-height:1.1}
.gv-stat span{font-size:12px;color:#5F5F5F}
.gv-run{padding:14px 0 12px;border-top:1px solid rgba(8,8,8,.07)}
.gv-run:first-of-type{border-top:0}
.gv-run .t{display:flex;align-items:center;gap:10px;font-size:14px;font-weight:600}
.gv-run p{margin:6px 0 0;font-size:12.5px;line-height:1.45;color:#5F5F5F}
.gv-tag{height:20px;padding:0 8px;border-radius:999px;display:inline-flex;align-items:center;gap:5px;font-family:'JetBrains Mono',monospace;font-size:10px;font-weight:400}
.gv-tag.ok{background:var(--lime);color:var(--ink)}
.gv-tag.err{background:rgba(232,97,60,.12);color:#080808}
.gv-tag.err i{width:6px;height:6px;border-radius:50%;background:#E8613C;display:inline-block}
.gv-fix{display:inline-flex;margin-top:8px;font-size:12.5px;font-weight:500;color:#3B7310}
.gv-note{margin-top:18px;color:#8C8C8C}
.gv-end{padding:76px 0}
.gv-end .gv-in{display:flex;align-items:center;justify-content:space-between;gap:30px;flex-wrap:wrap}
.gv-end h2{font-size:40px;letter-spacing:-.03em;font-weight:500;margin:0;line-height:1.05}
.gv-end p{margin:12px 0 0;color:rgba(255,255,255,.62);font-size:15px}
.gv-foot{display:flex;justify-content:space-between;align-items:center;padding:8px 30px 10px;color:rgba(255,255,255,.4)}
.gv-model-hero{position:absolute!important;inset:-4% -6% 0 -10%}
.gv-model-sm{width:100%;height:210px;margin:14px 0 22px}
.gv-drop{animation:gvflow 1.6s linear infinite}
@keyframes gvflow{to{stroke-dashoffset:-16}}
@media (prefers-reduced-motion:reduce){.gv-drop{animation:none}}
@media (max-width:1180px){
.gv-scene{position:relative;right:auto;top:auto;width:100%;height:auto;aspect-ratio:820/640;margin-top:30px}
.gv-text{max-width:none}
.gv-cols{grid-template-columns:1fr 1fr}
.gv-col:nth-child(3){border-left:0;padding-left:0}
.gv-board{height:auto;display:grid;gap:14px}
.gv-card{position:relative;left:auto;right:auto;top:auto;width:auto}
}
@media (max-width:720px){
.gv-in{padding:0 22px}
.gv-h1,.gv-h2{font-size:42px}
.gv-links,.gv-float{display:none}
.gv-notch{width:180px}
.gv-cols{grid-template-columns:1fr}
.gv-col{border-left:0;padding-left:0}
.gv-sec{padding:80px 0 50px}
}
`

/* ---------- Seite ---------- */
export default function GenesisVision(props) {
  const [r2, on2] = useOn(0.25)
  const [r3, on3] = useOn(0.3)
  const [r2h, on2h] = useOn(0.6)
  const [r3h, on3h] = useOn(0.6)
  const cols = [
    { n: "Schritt 01", t: "In eigenen Worten", p: "Sie beschreiben die Aufgabe als Satz. Der KI-Builder setzt daraus die Schritte auf die Arbeitsfläche.", I: Ill1, m: props.describeModel },
    { n: "Schritt 02", t: "Jeden Schritt prüfen", p: "Ein Testlauf mit Beispieldaten zeigt bei jedem Schritt, was hereinkam und was weiterging.", I: Ill2, m: props.checkModel },
    { n: "Schritt 03", t: "Viele Einträge, ein Ablauf", p: "Ob zehn oder zehntausend Einträge: Der Workflow arbeitet jeden gleich ab, bei seinem Auslöser.", I: Ill3, m: props.manyModel },
    { n: "Schritt 04", t: "Jeder Lauf bleibt sichtbar", p: "Im Verlauf steht jeder Lauf mit seinen Daten. Hängt ein Schritt, schlägt die KI die Reparatur vor.", I: Ill4, m: props.historyModel },
  ]
  return (
    <div className="gv" style={props.style}>
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wght@400;500;600&family=JetBrains+Mono:wght@400;500&display=swap" />
      <style>{CSS}</style>

      {/* HERO – Dunkelglas */}
      <section className="gv-frame gv-dark gv-hero">
        <div className="gv-ground">
          <i style={{ right: "-12%", top: "-25%", width: "62%", height: "85%", background: "#3A4650", opacity: 0.5 }} />
          <i style={{ left: "-18%", bottom: "-35%", width: "58%", height: "75%", background: "#262C31", opacity: 0.9 }} />
          <i style={{ right: "6%", bottom: "-30%", width: "55%", height: "62%", background: "#5B6670", opacity: 0.42 }} />
          <i className="st" style={{ right: "34%", top: "-15%", width: "13%", height: "130%", background: "rgba(201,210,216,.13)" }} />
        </div>
        <nav className="gv-nav">
          <div className="gv-links">
            <a href="#">Produkt</a>
            <a href="#">Preise</a>
            <a href="#">Doku</a>
          </div>
          <div className="gv-notch">
            <Mark size={40} />
          </div>
          <a className="gv-btn" href="#">Anmelden</a>
        </nav>
        <div className="gv-in">
          <div className="gv-body">
            <div className="gv-text">
              <Up on d={0.05}>
                <div className="gv-chips">
                  <span className="gv-chip gv-mono">Gehostet in der EU · AV-Vertrag</span>
                  <span className="gv-chip gv-mono">
                    Status <i /> bereit
                  </span>
                </div>
              </Up>
              <h1 className="gv-h1">
                <Reveal className="g" text="Ein Satz rein." delay={0.15} />
                <br />
                <Reveal text="Ein Workflow raus." delay={0.55} />
              </h1>
              <Up on d={1.0}>
                <p className="gv-lead">Beschreiben Sie eine Aufgabe in eigenen Worten. Der KI-Builder setzt sie als Schritte auf die Arbeitsfläche. Sie prüfen jeden Schritt und schalten ein.</p>
              </Up>
              <Up on d={1.15}>
                <div className="gv-acts">
                  <a className="gv-cta" href="#">
                    Kostenlos starten
                    <b>
                      <Arrow c={LIME} />
                    </b>
                  </a>
                  <a className="gv-ghost" href="#">So funktioniert’s</a>
                </div>
              </Up>
            </div>
            <div className="gv-scene">
              {props.heroModel ? <ModelView src={props.heroModel} dark className="gv-model-hero" yaw={props.heroYaw} elevation={props.heroElevation} zoom={props.heroZoom} /> : <HeroScene />}
              <Up on d={2.4} className="gv-float">
                <div className="gv-mono">Testlauf · Anfragen verteilen</div>
                <p>Die Anfrage ging an den Vertrieb. Fünf Schritte, jeder erfolgreich.</p>
                <span className="gv-ok">✓ erledigt</span>
              </Up>
            </div>
          </div>
          <Up on d={1.4} className="gv-trust">
            <div className="gv-mono">Verbunden mit 2.600+ Apps</div>
            <div className="gv-apps">
              <span>Gmail</span>
              <span>Slack</span>
              <span>DATEV</span>
              <span>sevDesk</span>
              <span>HubSpot</span>
              <span>Shopify</span>
            </div>
          </Up>
        </div>
      </section>

      {/* SO ARBEITET GENESIS – Milchglas */}
      <section className="gv-frame gv-light gv-sec">
        <div className="gv-ground">
          <i style={{ left: "-10%", top: "-30%", width: "60%", height: "70%", background: "#FFFFFF", opacity: 0.9 }} />
          <i style={{ right: "-15%", top: "10%", width: "50%", height: "70%", background: "#B9C1C8", opacity: 0.45 }} />
          <i className="st" style={{ left: "40%", top: "-20%", width: "12%", height: "120%", background: "rgba(255,255,255,.8)" }} />
        </div>
        <div className="gv-in">
          <div ref={r2h}>
            <div className="gv-mono gv-label">So arbeitet Genesis</div>
            <h2 className="gv-h2">
              <Reveal text="Gebaut für die Arbeit," on={on2h} />
              <br />
              <Reveal className="g" text="die sonst liegen bleibt." on={on2h} delay={0.35} />
            </h2>
            <Up on={on2h} d={0.7}>
              <p className="gv-sub">Genesis übernimmt die Klickarbeit zwischen Ihren Apps. Die Entscheidung bleibt bei jedem Schritt bei Ihnen.</p>
            </Up>
          </div>
          <div className="gv-cols" ref={r2}>
            {cols.map((c, i) => (
              <Up key={i} on={on2} d={i * 0.12} className="gv-col">
                <div className="gv-mono">{c.n}</div>
                {c.m ? <ModelView src={c.m} className="gv-model-sm" yaw={props.smallYaw} elevation={32} zoom={1.05} sway={0.2} /> : <c.I on={on2} />}
                <h3>{c.t}</h3>
                <p>{c.p}</p>
              </Up>
            ))}
          </div>
          <a className="gv-more" href="#">
            So arbeitet der KI-Builder <Arrow />
          </a>
        </div>
      </section>

      {/* VERLAUF – Milchglas */}
      <section className="gv-frame gv-light gv-sec">
        <div className="gv-ground">
          <i style={{ right: "-10%", top: "-20%", width: "55%", height: "70%", background: "#FFFFFF", opacity: 0.95 }} />
          <i style={{ left: "-10%", bottom: "-30%", width: "55%", height: "70%", background: "#C7CCD1", opacity: 0.6 }} />
        </div>
        <div className="gv-in">
          <div ref={r3h}>
            <div className="gv-mono gv-label">Verlauf</div>
            <h2 className="gv-h2">
              <Reveal text="Sie sehen jeden Lauf," on={on3h} />
              <br />
              <Reveal className="g" text="bevor jemand fragt." on={on3h} delay={0.35} />
            </h2>
            <Up on={on3h} d={0.7}>
              <p className="gv-sub">Läufe, Einträge und Fehler an einem Ort. Hängt ein Schritt, schlägt der KI-Builder die Reparatur vor, und Sie entscheiden.</p>
            </Up>
          </div>
          <div className="gv-board" ref={r3}>
            <Up on={on3} d={0} className="gv-card gv-ca">
              <div className="gv-ch">
                <span>Läufe nach Tag</span>
                <em>2026</em>
              </div>
              <div className="gv-stat">
                <div>
                  <b>12.480</b>
                  <span>Läufe diesen Monat</span>
                </div>
                <div>
                  <b>3.912</b>
                  <span>ganz ohne Handarbeit</span>
                </div>
              </div>
              <Heat on={on3} />
            </Up>
            <Up on={on3} d={0.12} className="gv-card gv-cb">
              <div className="gv-ch">
                <span>Was noch Handarbeit braucht</span>
              </div>
              <div className="gv-stat">
                <div>
                  <b>996</b>
                  <span>automatisch erledigt</span>
                </div>
                <div>
                  <b>4</b>
                  <span>für Menschen</span>
                </div>
              </div>
              <Stream on={on3} />
            </Up>
            <Up on={on3} d={0.3} className="gv-card gv-cc">
              <div className="gv-ch">
                <span>Verlauf · heute</span>
                <em>30.11.</em>
              </div>
              <div style={{ marginTop: 10 }}>
                <div className="gv-run">
                  <div className="t">
                    Anfragen verteilen <span className="gv-tag ok">✓ erledigt</span>
                  </div>
                  <p>12 Einträge · 5 Schritte · 1,4 s</p>
                </div>
                <div className="gv-run">
                  <div className="t">
                    Rechnungen in die Buchhaltung{" "}
                    <span className="gv-tag err">
                      <i />
                      Fehler
                    </span>
                  </div>
                  <p>Schritt 4 · Zugang zu sevDesk abgelaufen</p>
                  <span className="gv-fix">KI-Builder schlägt eine Reparatur vor</span>
                </div>
                <div className="gv-run">
                  <div className="t">
                    Support-Anfragen sortieren <span className="gv-tag ok">✓ erledigt</span>
                  </div>
                  <p>38 Einträge · 4 Schritte · 2,1 s</p>
                </div>
              </div>
            </Up>
          </div>
          <div className="gv-mono gv-note">Beispieldaten</div>
        </div>
      </section>

      {/* ABSCHLUSS – Dunkelglas */}
      <section className="gv-frame gv-dark gv-end">
        <div className="gv-ground">
          <i style={{ right: "-10%", top: "-60%", width: "50%", height: "180%", background: "#3A4650", opacity: 0.45 }} />
        </div>
        <div className="gv-in">
          <div>
            <h2>Starten Sie mit dem Free-Plan.</h2>
            <p>Keine Karte nötig. Upgraden Sie, wenn Ihre Workflows mehr brauchen.</p>
          </div>
          <a className="gv-cta" href="#">
            Kostenlos starten
            <b>
              <Arrow c={LIME} />
            </b>
          </a>
        </div>
      </section>
      <div className="gv-foot gv-mono">
        <span>© 2026 nexonline · Genesis</span>
        <span>Vision · Entwurf</span>
      </div>
    </div>
  )
}

const CDN = "https://cdn.jsdelivr.net/gh/jahnjoshuacremer-ops/genesis-vision-3d@v1/"
GenesisVision.defaultProps = {
  heroModel: CDN + "01-hero-plattform.glb",
  describeModel: CDN + "02-beschreiben.glb",
  checkModel: CDN + "03-pruefen.glb",
  manyModel: CDN + "04-viele-eintraege.glb",
  historyModel: CDN + "05-verlauf.glb",
  heroYaw: 0,
  heroElevation: 30,
  heroZoom: 0.88,
  smallYaw: 0,
}

/* Eigenschaften im Framer-Panel: hier die GLB-Dateien aus Tripo hineinziehen */
addPropertyControls(GenesisVision, {
  heroModel: { type: ControlType.File, title: "3D Hero", allowedFileTypes: ["glb", "gltf"] },
  heroYaw: { type: ControlType.Number, title: "Hero Drehung", min: -180, max: 180, step: 1, unit: "°" },
  heroElevation: { type: ControlType.Number, title: "Hero Blickhöhe", min: 5, max: 80, step: 1, unit: "°" },
  heroZoom: { type: ControlType.Number, title: "Hero Zoom", min: 0.5, max: 2, step: 0.05 },
  describeModel: { type: ControlType.File, title: "3D Schritt 01", allowedFileTypes: ["glb", "gltf"] },
  checkModel: { type: ControlType.File, title: "3D Schritt 02", allowedFileTypes: ["glb", "gltf"] },
  manyModel: { type: ControlType.File, title: "3D Schritt 03", allowedFileTypes: ["glb", "gltf"] },
  historyModel: { type: ControlType.File, title: "3D Schritt 04", allowedFileTypes: ["glb", "gltf"] },
  smallYaw: { type: ControlType.Number, title: "Schritte Drehung", min: -180, max: 180, step: 1, unit: "°" },
})
