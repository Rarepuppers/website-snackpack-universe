import {search} from './go-board.js'
onmessage=e=>postMessage({id:e.data.id,...search(e.data)})
