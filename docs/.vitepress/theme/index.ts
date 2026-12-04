import DefaultTheme from 'vitepress/theme'
import './custom.css'
import Shot from './components/Shot.vue'
import Cards from './components/Cards.vue'

export default {
  extends: DefaultTheme,
  enhanceApp({ app }: { app: any }) {
    app.component('Shot', Shot)
    app.component('Cards', Cards)
  },
}
