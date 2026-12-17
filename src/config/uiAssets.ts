const root = '/static/assets'
const leafIcon = root + '/icons/leaf.svg'

export const uiAssets = {
  homeAtmosphere: {
    sunlightMonstera: root + '/atmosphere/E01.jpg',
    naturalLightMonstera: root + '/atmosphere/E03.jpg',
    indoorPlanter: root + '/atmosphere/E04.jpg',
  },
  homeDecoration: {
    silverDollar: root + '/decorations/eucalyptus-01.png',
    seededEucalyptus: root + '/decorations/eucalyptus-02.png',
    curvedEucalyptus: root + '/decorations/eucalyptus-06.png',
    shortEucalyptus: root + '/decorations/eucalyptus-08.png',
    monsteraLeaf: root + '/decorations/tropical-leaves-01.png',
    philodendronLeaf: root + '/decorations/tropical-leaves-04.png',
    elephantEarLeaf: root + '/decorations/tropical-leaves-07.png',
  },
  taskCard: {
    photoPlaceholder: leafIcon,
  },
  plantImages: {
    echeveria: root + '/plants/other/succulents-01.png',
    aloe: root + '/plants/other/succulents-02.png',
    kalanchoe: root + '/plants/other/succulents-09.png',
  },
  backgrounds: {
    creamPaper: root + '/backgrounds/B01.jpg',
    beigePaper: root + '/backgrounds/B02.jpg',
  },
  icons: {
    calendar: root + '/icons/calendar.svg',
    camera: root + '/icons/camera.svg',
    completed: root + '/icons/circle-check.svg',
    water: root + '/icons/droplet.svg',
    moisture: root + '/icons/droplets.svg',
    flower: root + '/icons/flower-2.svg',
    image: root + '/icons/image.svg',
    leaf: leafIcon,
    prune: root + '/icons/scissors.svg',
    search: root + '/icons/search.svg',
    settings: root + '/icons/settings.svg',
    sprout: root + '/icons/sprout.svg',
    sun: root + '/icons/sun.svg',
    temperature: root + '/icons/thermometer.svg',
  },
  emptyStates: {
    noPlants: root + '/empty-states/undraw_gardening_jck1.svg',
  },
  animations: {
    growth: null as string | null,
    watering: null as string | null,
    success: null as string | null,
  },
} as const

const plantPreviewFiles = [
  { name: '龟背竹', file: 'guibeizhu.jpg' }, { name: '琴叶榕', file: 'qinyerong.jpg' },
  { name: '圆叶竹芋', file: 'yuanyezhuyu.jpg' }, { name: '绿萝', file: 'lvluo.jpg' },
  { name: '虎皮兰', file: 'hupilan.jpg' }, { name: '白掌', file: 'baizhang.jpg' },
  { name: '心叶蔓绿绒', file: 'xinyemanlvrong.jpg' }, { name: '吊兰', file: 'diaolan.jpg' },
  { name: '金钱树', file: 'jinqianshu.jpg' }, { name: '文竹', file: 'wenzhu.jpg' },
  { name: '蝴蝶兰', file: 'hudielan.jpg' }, { name: '玉树', file: 'yushu.jpg' },
  { name: '拟石莲花', file: 'nishilianhua.jpg' }, { name: '生石花', file: 'shengshihua.jpg' },
  { name: '长寿花', file: 'changshouhua.jpg' },
]

export const plantPreviewPhotos = plantPreviewFiles.map(photo => ({
  name: photo.name,
  src: root + '/plants/pothos/' + photo.file,
}))
