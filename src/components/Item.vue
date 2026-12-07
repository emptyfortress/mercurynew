<script setup lang="ts">
import { ref, computed } from 'vue'
import { motion } from 'motion-v'
import AppPreviewNew from '@/components/AppPreviewNew.vue'
import IconMenu from '@/components/IconMenu.vue'
import { useQuasar } from 'quasar'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import ShareDialog from '@/components/ShareDialog.vue'
import {
	getAppPublicationStatus,
	getAppPublicationStatusLabel,
} from '@/constants/appPublicationStatuses'
import { spring } from '@/utils/springConstants'
import { useReducedMotion } from '@/composable/useReducedMotion'

const expanded = defineModel('expanded')
const tapes = defineModel<App[]>('tapes')
const activeItem = defineModel<string>('activeItem')

const { reducedMotion } = useReducedMotion()

const Div = motion.div
// const Div = computed(() => {
// 	return reducedMotion.value ? 'div' : motion.div
// })

const emit = defineEmits(['duplicate', 'drag'])

const action = async (item: App) => {
	expanded.value = true
	activeItem.value = item.id
}

const initial = {
	opacity: 0,
	y: -20,
}

const animate = {
	opacity: 1,
	y: 0,
}

const $q = useQuasar()
const mode = ref('version')
const remove = (el: App) => {
	const ind = tapes.value?.findIndex((item) => item.id == el.id)
	if (ind !== undefined && el.published == 0) {
		tapes.value?.splice(ind, 1)
		expanded.value = false
		$q.notify({
			message: 'Приложение удалено',
			color: 'negative',
			icon: 'mdi-check-bold',
			actions: [
				{
					label: 'Отмена',
					color: 'white',
					handler: () => {
						/* ... */
					},
				},
			],
		})
	}
	if (ind !== undefined && el.published == 2) {
		mode.value = 'version'
		showDialog()
	}
	if (ind !== undefined && el.published == 1) {
		mode.value = 'version1'
		showDialog()
	}
}

const calcGhost = computed(() => {
	let ind = tapes.value?.findIndex((item) => item.id == activeItem.value)

	if (ind !== -1) {
		return `cl-${ind! + 1}`
	}
	return ''
})

const label = computed(() => {
	let item = tapes.value?.find((el) => el.id == activeItem.value)
	if (item) return item.label
	return ''
})

const setIcon = (icon: any) => {
	let item = tapes.value?.find((el) => el.id == activeItem.value)
	if (item) {
		item.pic = icon
	}
}

const ghostItem = ref()

const duble = (e: App) => {
	emit('duplicate', e)
}

const dialog = ref(false)
const showDialog = () => {
	dialog.value = !dialog.value
}

const calcDraggable = (id: string) => {
	return activeItem.value == id ? false : true
}

const shareDialog = ref(false)
</script>

<template lang="pug">
Div.it(v-for="item in tapes", :key="item.id",
	:draggable='calcDraggable(item.id)'
	@click.stop='action(item)',
	:layout-id="item.id"
	:initial="initial"
	:animate="animate"
	:transition="spring"
	:class='{ active: expanded && item.id === activeItem }'
	@dragstart="emit('drag', item)"
)
	.ttt
		.myhead(v-if='expanded && item.id == activeItem')
			.head
				span(@click.stop) {{ item.label }}
					q-popup-edit(v-model="item.label" auto-save v-slot="scope")
						q-input(v-model="scope.value" dense autofocus @keyup.enter="scope.set")

			.user
				q-btn(flat round icon="mdi-share-variant" color="primary" dense size='12px' @click='shareDialog = !shareDialog') 
					q-tooltip Предоставить доступ
					ShareDialog(v-model="shareDialog" v-model:multiuser='item.multiuser')


				template(v-if='item.multiuser')
					q-avatar(size='24px' color="positive" text-color="white") РЛ
						q-tooltip Роза Львовна
					q-avatar(size='24px' color="warning" text-color="black") СК
						q-tooltip Сирень Крокодиловна

		template(v-else)
			span {{ item.label }}

		AppPreviewNew(
			v-if='activeItem == item.id'
			:item='item',
			@remove='remove'
			@duplicate='duble'
		)

		.img(v-if='expanded && item.id === activeItem' @click.stop)
			component(:is='item.pic')
			IconMenu(@select='setIcon' :icon='item.pic.name')

		span.img.text-secondary.q-mb-sm(v-else)
			q-icon(:name="getAppPublicationStatus(item.published)?.icon ?? 'none'")
			span.app-tile-status__label {{ getAppPublicationStatusLabel(item.published) }}
			q-tooltip {{ getAppPublicationStatusLabel(item.published) }}

.ghostItem(ref='ghostItem'
	v-if='expanded',
	:class='calcGhost'
	@click.stop
)
	div {{ label }}

ConfirmDialog(v-model="dialog" :mode='mode')
</template>

<style scoped lang="scss">
.app-tile-status__label {
	position: absolute;
	width: 1px;
	height: 1px;
	overflow: hidden;
	clip-path: inset(50%);
	white-space: nowrap;
}

.parent.end .it.active {
	width: 780px;
	min-height: 450px;
	max-height: calc(100vh - 120px);
	overflow: auto;
	padding: 0;
	// padding-bottom: 5rem;
	cursor: default;
	.ttt {
		width: 100%;
		height: 100%;
		padding: 1rem;
	}
}
.myhead {
	margin-left: 5rem;
}

.ghostItem {
	height: 100%;
	border-radius: 0.5rem;
	border: 1px dashed $secondary;
	display: flex;
	align-items: center;
	justify-content: center;
	font-size: 0.7rem;
	color: hsl(212 38% 53% / 1);
}
.head {
	display: flex;
	justify-content: space-between;
	align-items: center;
	span {
		color: $primary;
		border-bottom: 1px dotted $primary;
		cursor: pointer;
	}
}
.fuc {
	width: 100%;
	height: 100%;
	background: #ccc;
}
.cog {
	position: absolute;
	bottom: 0.3rem;
	right: 0.5rem;
	font-size: 1.2rem;
	color: var(--icon);
}
.to {
	position: absolute;
	bottom: 1rem;
	left: 50%;
	transform: translateX(-50%);
}
.selected {
	background: var(--selection);
}
.user {
	position: absolute;
	top: 1rem;
	right: 1rem;
	display: flex;
	gap: 0.25rem;
}
</style>
