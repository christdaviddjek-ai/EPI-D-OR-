import { createRoot } from 'react-dom/client'
import '@fontsource-variable/bricolage-grotesque'
import '@fontsource-variable/instrument-sans'
import '@fontsource/pacifico'
import './style.css'
import './shop/shop.css'
import './menu/menu.css'
import App from './App'

createRoot(document.getElementById('root')).render(<App />)
