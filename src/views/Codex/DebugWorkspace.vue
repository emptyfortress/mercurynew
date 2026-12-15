<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useEventListener, useResizeObserver } from '@vueuse/core'
import type { TouchPanValue } from 'quasar'
import AssistantProcessDiagram from '@/components/AssistantProcessDiagram.vue'
import IconovenTransfer from '@/components/icons/IconovenTransfer.vue'
import MdiPencilOutline from '@/components/icons/MdiPencilOutline.vue'
import RoleRulesOptions from '@/components/RoleRulesOptions.vue'
import {
	ROLES,
	TASK_TITLES,
	TITLES,
	TripForm,
	advanceTrial,
	checkPlan,
	createTrial,
	getTrialProblem,
	type IIssue,
	type ITransition,
	type ITrial,
	type Position,
	type Role,
	type Stage,
} from '@/views/Assistent3'
import { formsArtifact, type ChatContext } from './Artifacts'
import {
	BUSINESS_TRIP_ASSIGNEES,
	BUSINESS_TRIP_PLAN as plan,
	BUSINESS_TRIP_ROLES,
} from './BusinessTripPlan'

const STAGE_NODES = {
	submit: 'request',
	review: 'manager',
	revise: 'revision',
	expenses: 'accounting',
	done: 'approved',
} satisfies Record<Position, string>
const LANE_ROLES: Record<string, Role | undefined> = {
	'lane-employee': 'author',
	'lane-manager': 'manager',
	'lane-accounting': 'accountant',
}
const stagesByNode = new Map(
	(Object.keys(STAGE_NODES) as Position[]).map((stage) => [STAGE_NODES[stage], stage] as const)
)

const trial = defineModel<ITrial>('trial')
const issues = defineModel<IIssue[]>('issues')
const roleRules = defineModel<Partial<Record<Role, string>>>('roleRules')
const emit = defineEmits<{
	editDiagram: []
	editForm: [stage: Stage]
	inspectionContext: [context: ChatContext | undefined]
}>()
const DIALOG_MARGIN = 24
const NODE_GAP = 32
const diagram = ref<InstanceType<typeof AssistantProcessDiagram>>()
const showDocumentStates = ref(false)
const dialogOpen = ref(false)
const dialogFrame = ref<HTMLElement>()
const dialogOffset = ref({ x: 0, y: 0 })
const dialogLimits = ref<{ width: number; height: number }>()
const openingAnchor = ref<ReturnType<InstanceType<typeof AssistantProcessDiagram>['getNodeRect']>>()
const dialogStyle = computed(() => ({
	left: `${dialogOffset.value.x}px`,
	top: `${dialogOffset.value.y}px`,
	maxWidth: dialogLimits.value && `min(calc(100vw - 48px), ${dialogLimits.value.width}px)`,
	maxHeight: dialogLimits.value && `min(calc(100dvh - 48px), ${dialogLimits.value.height}px)`,
	visibility: openingAnchor.value ? 'hidden' as const : undefined,
}))
let dragOrigin = { x: 0, y: 0 }
const inspectedStage = ref<Position>()
const inspectedRole = ref<Role>()
const ruleDraft = ref<string>()
const problem = ref('')
const activeStage = computed(() => trial.value?.at ?? 'submit')
const selectedStage = computed(() => inspectedStage.value ?? activeStage.value)
const highlightedNode = computed(() => {
	if (!dialogOpen.value) return STAGE_NODES[activeStage.value]
	if (!inspectedRole.value) return STAGE_NODES[selectedStage.value]
	return Object.keys(LANE_ROLES).find((id) => LANE_ROLES[id] === inspectedRole.value)
})
const activeForm = computed(() => selectedStage.value === trial.value?.at)
const trialAction = computed(() => {
	if (!trial.value) return 'Начать пробную заявку'
	return trial.value.at === 'done' ? 'Посмотреть итоги' : 'Открыть'
})
const dialogTitle = computed(() => {
	if (inspectedRole.value) return ROLES[inspectedRole.value]
	if (selectedStage.value === 'done') return 'Итоги пробной заявки'
	return TITLES[selectedStage.value]
})
const inspectionContext = computed<ChatContext | undefined>(() => {
	if (!dialogOpen.value) return

	const role = inspectedRole.value
	if (role) return { id: `roles:${role}`, label: dialogTitle.value, icon: 'mdi-account-outline' }

	const stage = selectedStage.value
	if (stage === 'done') return

	return {
		id: `forms:${stage}`,
		label: `Форма «${TASK_TITLES[stage]}»`,
		icon: formsArtifact.icon,
	}
})
watch(inspectionContext, (context) => emit('inspectionContext', context))

const preview = createTrial()

function placeDialog() {
	const frame = dialogFrame.value
	const anchor = openingAnchor.value
	if (!anchor || !frame) return

	const left = DIALOG_MARGIN
	const top = DIALOG_MARGIN
	const right = window.innerWidth - DIALOG_MARGIN
	const bottom = window.innerHeight - DIALOG_MARGIN
	const regions = [
		{ left: anchor.right + NODE_GAP, top, right, bottom },
		{ left, top, right: anchor.left - NODE_GAP, bottom },
		{ left, top: anchor.bottom + NODE_GAP, right, bottom },
		{ left, top, right, bottom: anchor.top - NODE_GAP },
	]
	const candidates = regions
		.map((region) => ({
			...region,
			width: Math.min(frame.offsetWidth, region.right - region.left),
			height: Math.min(frame.offsetHeight, region.bottom - region.top),
		}))
		.filter(({ width, height }) => width > 0 && height > 0)
		.sort((a, b) => b.width * b.height - a.width * a.height)

	const placement = candidates[0]
	if (placement) {
		const { width, height } = placement
		const x = Math.max(placement.left, Math.min(
			(anchor.left + anchor.right - width) / 2,
			placement.right - width,
		))
		const y = Math.max(placement.top, Math.min(
			(anchor.top + anchor.bottom - height) / 2,
			placement.bottom - height,
		))
		dialogLimits.value = {
			width: placement.right - placement.left,
			height: placement.bottom - placement.top,
		}
		dialogOffset.value = {
			x: x + width / 2 - window.innerWidth / 2,
			y: y + height / 2 - window.innerHeight / 2,
		}
	}
	openingAnchor.value = undefined
}

watch([dialogFrame, openingAnchor], placeDialog, { flush: 'post' })

function moveDialog(x: number, y: number) {
	const frame = dialogFrame.value
	if (!frame) return

	const maxX = Math.max(0, (window.innerWidth - frame.offsetWidth) / 2 - DIALOG_MARGIN)
	const maxY = Math.max(0, (window.innerHeight - frame.offsetHeight) / 2 - DIALOG_MARGIN)
	dialogOffset.value = {
		x: Math.max(-maxX, Math.min(x, maxX)),
		y: Math.max(-maxY, Math.min(y, maxY)),
	}
}

function keepDialogInView() {
	moveDialog(dialogOffset.value.x, dialogOffset.value.y)
}

useResizeObserver(dialogFrame, keepDialogInView)
useEventListener('resize', keepDialogInView)

const dragDialog: NonNullable<TouchPanValue> = ({ isFirst, offset }) => {
	if (!offset) return
	if (isFirst) dragOrigin = dialogOffset.value
	moveDialog(dragOrigin.x + (offset.x ?? 0), dragOrigin.y + (offset.y ?? 0))
}

function openStage(stage: Position, fromDiagram = false) {
	if (!dialogOpen.value || fromDiagram) {
		dialogOffset.value = { x: 0, y: 0 }
		dialogLimits.value = undefined
		openingAnchor.value = diagram.value?.getNodeRect(STAGE_NODES[stage])
	}
	inspectedRole.value = undefined
	inspectedStage.value = stage
	problem.value = ''
	dialogOpen.value = true
}

function openRole(role: Role) {
	if (!dialogOpen.value) {
		dialogOffset.value = { x: 0, y: 0 }
		dialogLimits.value = undefined
		openingAnchor.value = undefined
	}
	inspectedRole.value = role
	ruleDraft.value = roleRules.value?.[role]
	inspectedStage.value = undefined
	dialogOpen.value = true
}

function saveRoleRule() {
	if (!inspectedRole.value) return

	roleRules.value = { ...roleRules.value, [inspectedRole.value]: ruleDraft.value }
	dialogOpen.value = false
}

function inspectNode(id: string) {
	const role = LANE_ROLES[id]
	if (role) {
		openRole(role)
		return
	}

	const stage = stagesByNode.get(id)
	if (stage) openStage(stage, true)
}

function openTrial() {
	const current = trial.value ?? createTrial()
	trial.value = current
	openStage(current.at)
}

function editForm() {
	const stage = selectedStage.value
	if (stage === 'done') return

	dialogOpen.value = false
	emit('editForm', stage)
}

function restartTrial() {
	const fresh = createTrial()
	trial.value = fresh
	openStage(fresh.at)
}

function updateValue(id: string, value: string) {
	if (!trial.value || !activeForm.value) return
	trial.value.values[id] = value
	problem.value = ''
}

function updateComment(value: string) {
	if (!trial.value || !activeForm.value) return
	trial.value.comment = value
	problem.value = ''
}

function act(transition: ITransition) {
	if (!trial.value || !activeForm.value) return
	problem.value = getTrialProblem(plan, trial.value, transition)
	if (!problem.value && advanceTrial(plan, trial.value, transition)) openStage(trial.value.at)
}
</script>

<template lang="pug">
.col.overflow-auto
	.codex-debug.q-pa-md
		p.q-mb-md {{ plan.goal }} Выберите этап или роль на диаграмме, чтобы открыть свойства.
		.row.items-center.q-gutter-sm.q-mb-md
			span(v-if='trial' role='status')
				template(v-if='activeStage === "done"') Маршрут пройден
				template(v-else='')
					| Текущий этап:
					strong.inline-block.q-ml-xs.q-px-sm.q-py-xs.rounded-borders.bg-blue-1.text-primary
						| {{ TITLES[activeStage] }}
			q-btn(
				v-if='trial?.at === "done"'
				outline no-caps color='primary'
				label='Начать заново'
				aria-haspopup='dialog'
				@click='restartTrial'
			)
			q-btn(
				unelevated no-caps color='primary'
				:label='trialAction'
				aria-haspopup='dialog'
				@click='openTrial'
			)
			q-space
			q-btn(
				:outline='!showDocumentStates'
				:unelevated='showDocumentStates'
				no-caps color='primary'
				:aria-pressed='showDocumentStates'
				@click='showDocumentStates = !showDocumentStates'
			)
				q-icon(left aria-hidden='true')
					IconovenTransfer
				| {{ showDocumentStates ? 'Скрыть состояния' : 'Показать состояния' }}
			q-btn(
				outline no-caps color='primary' label='Редактировать диаграмму'
				@click='emit("editDiagram")'
			)
		AssistantProcessDiagram(
			ref='diagram'
			preview inspect horizontal
			:show-document-states='showDocumentStates'
			:highlighted-node='highlightedNode'
			:focus-stage='dialogOpen && !inspectedRole'
			@inspect-node='inspectNode'
		)
		section.q-mt-lg(aria-labelledby='codex-debug-check-title')
			.row.items-center.justify-between.q-gutter-sm
				h2#codex-debug-check-title.text-subtitle1.text-weight-medium.q-my-none Автопроверка
				q-btn(
					outline no-caps color='primary' label='Запустить автопроверку'
					@click='issues = checkPlan(plan)'
				)
			div.q-mt-sm(v-if='issues' role='status')
				q-banner.codex-debug__feedback.rounded-borders(v-if='!issues.length' dense)
					template(#avatar)
						q-icon(name='mdi-check-circle-outline' color='positive')
					| Проверка пройдена. Замечаний нет.
				q-list(v-else separator)
					q-item(v-for='issue in issues' :key='issue.id')
						q-item-section
							q-item-label.text-weight-medium(
								:class='issue.blocking ? "text-negative" : "text-dark"'
							) {{ issue.blocking ? 'Ошибка' : 'Предупреждение' }} · {{ TITLES[issue.stage] }}
							q-item-label {{ issue.message }}
	q-dialog(
		v-model='dialogOpen'
		seamless
		aria-labelledby='codex-debug-detail-title'
	)
		.codex-debug__dialog(
			ref='dialogFrame'
			:class='{ "codex-debug__dialog_role": inspectedRole }'
			:style='dialogStyle'
			@keydown.esc.stop='dialogOpen = false'
		)
			q-card.codex-debug__dialog-main.column.no-wrap
				q-btn.close(round color='negative' icon='mdi-close' title='Закрыть' v-close-popup)
				h2#codex-debug-detail-title.codex-debug__dialog-title.text-h6.q-my-none.q-pa-md(
					v-touch-pan.prevent.mouse='dragDialog'
					tabindex='0'
					title='Переместить окно. С клавиатуры используйте стрелки.'
					@keydown.left.prevent='moveDialog(dialogOffset.x - 24, dialogOffset.y)'
					@keydown.right.prevent='moveDialog(dialogOffset.x + 24, dialogOffset.y)'
					@keydown.up.prevent='moveDialog(dialogOffset.x, dialogOffset.y - 24)'
					@keydown.down.prevent='moveDialog(dialogOffset.x, dialogOffset.y + 24)'
				) {{ dialogTitle }}
				.codex-debug__dialog-body
					q-card-section.q-pt-none(v-if='inspectedRole')
						p.q-mb-md {{ BUSINESS_TRIP_ROLES[inspectedRole] }}
						h3.text-subtitle1.text-weight-medium.q-mt-none.q-mb-sm Правила выбора
						RoleRulesOptions(:key='inspectedRole' v-model='ruleDraft')
						q-card-actions.q-pa-none.q-mt-sm(align='right')
							q-btn(flat color='primary' label='Отмена' v-close-popup)
							q-btn(unelevated color='primary' label='Сохранить' @click='saveRoleRule')
					q-card-section.q-pt-none(v-else-if='selectedStage === "done"')
						template(v-if='trial?.at === "done"')
							p Заявка прошла маршрут до конца. Фактические расходы подтверждены.
							dl.q-ma-none
								template(v-for='field in plan.fields' :key='field.id')
									dt.text-weight-medium {{ field.label }}
									dd.q-ml-none.q-mb-sm {{ trial.values[field.id] || '—' }}
							h3.text-subtitle2.q-my-sm Пройденные действия
							ol.q-my-none.q-pl-lg
								li(v-for='(entry, index) in trial.history' :key='index') {{ entry }}
						p.q-mb-none(v-else) Итоги появятся после подтверждения расходов.
					q-card-section.q-pt-none(v-else)
						p.q-mb-sm {{ BUSINESS_TRIP_ASSIGNEES[selectedStage] }}
						p.q-mb-sm(v-if='!activeForm') Действия доступны на текущем этапе пробной заявки.
						TripForm(
							:key='selectedStage'
							:plan='plan'
							:stage='selectedStage'
							:role='plan.stages[selectedStage].role'
							:trial='trial ?? preview'
							:interactive='activeForm'
							task
							@input='updateValue'
							@comment='updateComment'
							@act='act'
						)
						q-banner.codex-debug__feedback.text-negative.rounded-borders.q-mt-sm(
							v-if='problem' dense role='alert'
						) {{ problem }}
						q-expansion-item.q-mt-sm(
							v-if='trial?.history.length'
							dense icon='mdi-history' label='Пройденные действия'
						)
							ol.q-my-none.q-pl-lg
								li(v-for='(entry, index) in trial.history' :key='index') {{ entry }}
			q-card.col-auto(v-if='!inspectedRole && selectedStage !== "done"')
				q-card-section.q-py-sm.row.justify-center
					q-btn(flat no-caps color='primary' @click='editForm')
						q-icon(left aria-hidden='true')
							MdiPencilOutline
						| Редактировать форму
</template>

<style scoped lang="scss">
.codex-debug {
	width: min(100%, 920px);
	margin-inline: auto;
}

.codex-debug__dialog {
	--trip-line: var(--my-border-color);
	--trip-tint: var(--bgLight);
	position: relative;
	width: 560px;
	max-width: calc(100vw - 48px);
	display: flex;
	flex-direction: column;
	gap: 12px;
	overflow: visible;
}

.codex-debug__dialog-main {
	min-height: 0;
}

.codex-debug__dialog-body {
	min-height: 0;
	overflow: auto;
}

.codex-debug__dialog_role {
	width: 900px;
}

.codex-debug__dialog-title {
	flex: none;
	cursor: grab;
	touch-action: none;
	user-select: none;
}

.codex-debug__dialog-title:active {
	cursor: grabbing;
}

.codex-debug__dialog :deep(.trip-heading) {
	margin: 4px 0;
	font-size: 1rem;
	font-weight: 600;
	line-height: 1.5;
}

.codex-debug__dialog :deep(.trip-caption),
.codex-debug__dialog :deep(.trip-actions) {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 8px;
}

.codex-debug__dialog :deep(.trip-actions) {
	margin-top: 12px;
}

.codex-debug__feedback {
	background: var(--bgLight);
}
</style>
