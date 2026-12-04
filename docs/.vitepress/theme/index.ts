import DefaultTheme from 'vitepress/theme'
import './custom.css'
import Layout from './Layout.vue'
import Shot from './components/Shot.vue'
import Cards from './components/Cards.vue'
import Mascot from './components/Mascot.vue'
import NotFound from './components/NotFound.vue'
import { vMagnetic, vTilt, vSpotlight, vReveal } from './motion/directives'

export default {
  extends: DefaultTheme,
  Layout,
  enhanceApp({ app }: { app: any }) {
    app.component('Shot', Shot)
    app.component('Cards', Cards)
    app.component('Mascot', Mascot)
    app.component('NotFound', NotFound)
    app.directive('magnetic', vMagnetic)
    app.directive('tilt', vTilt)
    app.directive('spotlight', vSpotlight)
    app.directive('reveal', vReveal)
  },
}
