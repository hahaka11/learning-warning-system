// 引用样式
import './style.css'

// 引入createApp 用于创建应用
import { createApp } from 'vue'

// 引入App根组件
import App from './App.vue'

// 引入路由器
import router from './router'

//引入 element-plus
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'


// 创建一个应用
const app = createApp(App)
// 使用路由器
app.use(router,ElementPlus)
// 挂载整个应用到app容器中
app.mount('#app')
