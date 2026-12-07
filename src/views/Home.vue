<script setup lang="ts">
import { ref, computed, watch, onMounted, onUpdated, markRaw } from 'vue'
import { motion } from 'motion-v'
import { animations } from '@formkit/drag-and-drop'
import { useRouter, useRoute } from 'vue-router'
import { useDragAndDrop } from '@formkit/drag-and-drop/vue'
import { useApps } from '@/stores/apps'
import Item from '@/components/Item.vue'
import AddButtonNew1 from '@/components/common/AddButtonNew1.vue'
import { uid, useQuasar } from 'quasar'
import MdiApplicationBracesOutline from '@/components/icons/MdiApplicationBracesOutline.vue'
import ArchifyLogo from '@/components/icons/ArchifyLogo.vue'
import Empty from '@/components/Empty.vue'
import { spring } from '@/utils/springConstants'
import LoaderSkeleton from '@/components/LoaderSkeleton.vue'

const MdiApplicationBracesOutline1 = markRaw(MdiApplicationBracesOutline)
const myapps = useApps()
const router = useRouter()
const route = useRoute()
const activeItem = ref('')

// NEW: loading flag
const loading = ref(false)

// Функция для обновления URL при изменении состояния
const updateRouteParams = () => {
	router.push({
		params: {
			id: activeItem.value,
		},
	})
}
watch(activeItem, updateRouteParams)

// Функция для загрузки состояния из параметров маршрута
const loadStateFromRoute = () => {
	const app = myapps.apps.find((item) => item.id === route.params.id)
	activeItem.value = app?.id ?? ''
	expanded.value = Boolean(app)
	if (app) myapps.setCurrentApp(app)
}
// Загружаем состояние при монтировании компонента
onMounted(() => {
	loadStateFromRoute()
	// Show loader on every visit to main route if enabled
	if (route.path === '/' && myapps.showLoader) {
		loading.value = true
		setTimeout(() => {
			loading.value = false
		}, 2500)
	} else {
		loading.value = false
	}
})

// Загружаем состояние при изменении маршрута (например, при переходе назад/вперед)
watch(() => route.params.id, loadStateFromRoute)

// other code
const Div = motion.div

const config = {
	plugins: [animations()],
	dragPlaceholderClass: 'ghost',
	sortable: true,
	draggable: (child: HTMLElement) => {
		return child.classList.contains('it')
	},
}

const expanded = ref(false)
const [parent, tapes] = useDragAndDrop(myapps.apps, config)

watch(tapes, (val) => {
	if (val) {
		myapps.apps = tapes.value
	}
})

const back = () => {
	router.push('/')
	expanded.value = false
}

onUpdated(() => {
	myapps.setPath('/' + route.params.id.toString())
})

const $q = useQuasar()
const create = (e: any) => {
	let tmp = {
		id: e.id ?? uid(),
		label: e.label,
		descr: e.description,
		expand: false,
		over: false,
		version: '1',
		author: 'Орлов П.С.',
		created: 1755513353568,
		published: 0,
		group: 1,
		list: [],
		pic: e.pic,
		master: true,
		versions: [
			{
				id: 0,
				label: 'Базовая версия',
				value: 'Базовая версия',
				descr: 'Стартовая версия приложения',
				created: 1755513353568,
				author: 'Орлов П.С.',
				modified: null,
				published: 0,
				current: true,
			},
		],
	}
	tapes.value?.unshift(tmp)

	setTimeout(() => {
		$q.notify({
			icon: 'mdi-check-bold',
			color: 'positive',
			message: 'Добавлено приложение',
		})
	}, 1200)
}

const duble = (e: any) => {
	let tmp = {
		id: uid(),
		label: 'Копия приложения ' + e.label,
		descr: e.description,
		expand: false,
		over: false,
		version: '1',
		author: 'Орлов П.С.',
		created: 1755513353568,
		published: 0,
		group: 1,
		list: [],
		pic: e.pic,
		master: false,
		versions: [
			{
				id: 0,
				label: 'Базовая версия',
				value: 'Базовая версия',
				descr: 'Стартовая версия приложения',
				author: 'Орлов П.С.',
				created: 1755513353568,
				modified: null,
				published: 0,
				current: true,
			},
		],
	}
	tapes.value?.unshift(tmp)
}

const duple = ref(false)
const onDragEnterPlus = () => {
	duple.value = true
}
const onDragLeavePlus = () => {
	duple.value = false
}
const onDropPlus = () => {
	duple.value = false
	let tmp = {
		id: uid(),
		label: dragged.value!.label + '-copy',
		descr: dragged.value!.descr,
		expand: false,
		over: false,
		version: '1',
		author: 'Орлов П.С.',
		created: 1755513353568,
		published: 0,
		group: 1,
		list: [],
		pic: MdiApplicationBracesOutline1,
		master: false,
		versions: [] as Ver[],
	}
	tmp.versions.push(dragged.value!.versions[0])
	tapes.value?.unshift(tmp)

	setTimeout(() => {
		$q.notify({
			icon: 'mdi-check-bold',
			color: 'positive',
			message: 'Приложение дублировано',
		})
	}, 1200)
}

const row = computed(() => {
	return Math.floor(tapes.value.length / 4 + 1)
})
const row1 = computed(() => {
	return tapes.value.length + 1
})

const calcPlusClass = computed(() => {
	if (duple.value) return 'duplicate'
	if (expanded.value) return 'cl-0'
	// if (expanded.value) return `cl-${tapes.value.length}`
	return ''
})

const action = () => {
	if (expanded.value) {
		expanded.value = false
		activeItem.value = ''
	}
}
const dragged = ref<App | null>(null)
const startDrag = (e: any) => {
	dragged.value = e
}
</script>

<template lang="pug">
q-page(padding, @click='action')
	//- Loader overlay using LoaderSkeleton component
	LoaderSkeleton(v-if="loading" paddingTop='42px')
	.parent(ref='parent'
		:class="{'end': expanded}"
		@click.stop='back'
	)
		Div.plus(
			layout
			:transition='spring'
			@click.stop
			@dragover.prevent="onDragEnterPlus"
			@dragenter.prevent
			@dragleave="onDragLeavePlus"
			@drop='onDropPlus'
			:class="calcPlusClass"
		)
			AddButtonNew1(mode='app' @create='create')

		.cen( v-if='tapes.length == 0')
			Empty(mode='app')
		
		Item(
			v-model:expanded="expanded"
			v-model:tapes='tapes'
			v-model:activeItem="activeItem"
			@drag='startDrag'
			@duplicate="duble"
		)

	q-page-sticky(position='bottom-right' :offset='[24, 24]')
		q-btn(
			fab
			round
			color='white'
			text-color='primary'
			title='Диаграмма согласования договора'
			:to="{ name: 'contractApprovalWorkflow' }"
			@click.stop=''
		)
			ArchifyLogo.text-h5(aria-hidden='true')

</template>

<style scoped lang="scss">
.q-page {
	position: relative;
}
.header {
	font-size: 1.5rem;
	text-align: center;
}
.parent {
	grid-template-rows: repeat(v-bind(row), 170px);
	&.end {
		grid-template-rows: repeat(v-bind(row1), 80px);
	}
}
.par1 {
	margin-top: 1rem;
	width: 1100px;
	margin: 0 auto;
	display: grid;
	grid-template-columns: repeat(6, 170px);
	gap: 1rem;
	// justify-content: center;
	// align-items: center;
	.bl {
		display: flex;
		justify-content: center;
		align-items: center;
	}
}
.plus {
	width: 100%;
	height: 100%;
	display: flex;
	justify-content: center;
	align-items: center;

	&.duplicate {
		background: hsl(213 38% 81% / 1) !important;
		border: 2px dashed $primary;
		border-radius: 0.5rem;
	}
}
.cen {
	height: 170px;
	width: 170px;
	display: flex;
	align-items: center;
}
</style>
