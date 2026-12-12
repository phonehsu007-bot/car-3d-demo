// 各部位的介紹文字。內容是通用說明，不代表任何真實品牌或產品。
// Generic descriptions only. Not claims about any real product.

export const PARTS = {
  headlight: {
    zh: { name: '頭燈', text: '夜間與雨天的主要照明。點一下可以開關燈光。', tags: ['照明', '安全'] },
    en: { name: 'Headlights', text: 'Main lighting for night and rain. Tap again to switch the lights on or off.', tags: ['Lighting', 'Safety'] },
  },
  taillight: {
    zh: { name: '尾燈', text: '讓後方車輛看見你，煞車時會變得更亮。', tags: ['照明', '安全'] },
    en: { name: 'Tail lights', text: 'Keep you visible from behind and glow brighter when you brake.', tags: ['Lighting', 'Safety'] },
  },
  grille: {
    zh: { name: '水箱護罩', text: '讓空氣流進引擎室幫助散熱，也是車頭造型的重點。', tags: ['散熱', '造型'] },
    en: { name: 'Front grille', text: 'Lets air reach the engine bay for cooling, and shapes the face of the car.', tags: ['Cooling', 'Design'] },
  },
  tyre: {
    zh: { name: '輪胎', text: '車子唯一接觸地面的地方，胎紋負責排水和抓地。點一下看它轉動。', tags: ['抓地', '操控'] },
    en: { name: 'Tyres', text: 'The only part touching the road. The tread clears water and keeps grip. Tap to see it spin.', tags: ['Grip', 'Handling'] },
  },
  rim: {
    zh: { name: '輪框', text: '支撐輪胎的金屬輪圈，多輻式設計兼顧輕量與散熱。點一下看它轉動。', tags: ['輕量化', '造型'] },
    en: { name: 'Wheels', text: 'The metal rims that hold the tyres. A multi-spoke design keeps weight down and helps cooling. Tap to spin.', tags: ['Lightweight', 'Design'] },
  },
  door: {
    zh: { name: '車門', text: '四門設計方便前後座上下車，門內通常配有防撞結構。', tags: ['便利', '安全'] },
    en: { name: 'Doors', text: 'Four doors make it easy to get in front and back. Doors usually carry side-impact protection.', tags: ['Comfort', 'Safety'] },
  },
  mirror: {
    zh: { name: '後照鏡', text: '幫駕駛看清車側和後方，變換車道時特別重要。', tags: ['視野', '安全'] },
    en: { name: 'Side mirrors', text: 'Show the driver what is beside and behind the car, especially when changing lanes.', tags: ['Visibility', 'Safety'] },
  },
  glass: {
    zh: { name: '車窗與擋風玻璃', text: '大面積玻璃帶來開闊視野，深色隔熱膜讓車內更涼爽。', tags: ['視野', '舒適'] },
    en: { name: 'Windows', text: 'Large glass areas give a wide view, and a tinted film keeps the cabin cooler.', tags: ['Visibility', 'Comfort'] },
  },
  roof: {
    zh: { name: '車頂', text: '流線型車頂降低風阻，讓高速行駛更安靜。', tags: ['空氣力學'] },
    en: { name: 'Roof', text: 'A sloping roofline cuts wind resistance for a quieter ride at speed.', tags: ['Aerodynamics'] },
  },
  hood: {
    zh: { name: '引擎蓋', text: '保護引擎室，造型線條從車頭一路延伸到擋風玻璃。', tags: ['造型'] },
    en: { name: 'Bonnet', text: 'Covers the engine bay, with lines that run from the nose up to the windscreen.', tags: ['Design'] },
  },
  trunk: {
    zh: { name: '後車廂', text: '放行李和購物袋的空間，開口寬、好裝卸。', tags: ['空間', '便利'] },
    en: { name: 'Boot', text: 'Room for luggage and shopping, with a wide opening for easy loading.', tags: ['Space', 'Comfort'] },
  },
  bumper: {
    zh: { name: '保險桿', text: '吸收輕微碰撞的力量，保護車身與燈具。', tags: ['安全'] },
    en: { name: 'Bumpers', text: 'Absorb the force of minor knocks to protect the body and lights.', tags: ['Safety'] },
  },
  body: {
    zh: { name: '車身', text: '多層烤漆帶出光澤，可以在下方切換不同顏色試試看。', tags: ['烤漆', '造型'] },
    en: { name: 'Body', text: 'A multi-layer paint finish adds gloss. Try the colours below to see other options.', tags: ['Paint', 'Design'] },
  },
  exhaust: {
    zh: { name: '排氣尾管', text: '把引擎排出的廢氣導到車尾後方，雙出設計左右對稱。', tags: ['動力'] },
    en: { name: 'Exhaust', text: 'Carries engine exhaust out behind the car. Twin outlets keep the rear symmetric.', tags: ['Performance'] },
  },
};

export const UI = {
  zh: {
    title: '3D 互動展示車',
    hint: '單指拖曳旋轉　雙指縮放　點車子部位看介紹',
    reset: '重設視角',
    dots: '提示點',
    lang: 'EN',
    close: '關閉',
    paint: '車色',
    loading: '載入中…',
    noWebgl: '這台裝置的瀏覽器無法顯示 3D 畫面（不支援 WebGL）。',
  },
  en: {
    title: 'Interactive 3D Car',
    hint: 'Drag to rotate · Pinch to zoom · Tap a part to learn more',
    reset: 'Reset view',
    dots: 'Hotspots',
    lang: '中文',
    close: 'Close',
    paint: 'Paint',
    loading: 'Loading…',
    noWebgl: 'This browser cannot show 3D graphics (WebGL is not supported).',
  },
};
