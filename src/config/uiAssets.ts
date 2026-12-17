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

const plantPreviewNames = [
  '龟背竹', '琴叶榕', '圆叶竹芋', '绿萝', '虎皮兰', '白掌', '心叶蔓绿绒', '吊兰',
  '金钱树', '文竹', '蝴蝶兰', '玉树', '拟石莲花', '生石花', '长寿花',
]

export const plantPreviewPhotos = plantPreviewNames.map(name => ({
  name,
  src: root + '/plants/pothos/' + name + '.jpg',
}))
