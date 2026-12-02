<script setup lang="ts">
import { computed, ref } from 'vue'
import { useSessionStorage } from '@vueuse/core'
import TripIdea from './TripIdea.vue'
import StageEditor from './StageEditor.vue'
import FormPreview from './FormPreview.vue'
import TripCheck from './TripCheck.vue'
import { checkPlan, copyPlan, createPlan, createTrial, type IChange, type ITrial, type Page, type Stage } from './TripModel'

function newSession() {
	return {
		plan: createPlan(),
		confirmed: false,
		complete: false,
		page: 'idea' as Page,
		stage: 'submit' as Stage,
		trial: null as ITrial | null,
	}
}
const session = useSessionStorage('assistent3-trips-v1', newSession())
const resetOpen = ref(false)
const pages: { id: Page; label: string; icon: string }[] = [
	{ id: 'idea', label: 'Замысел', icon: 'mdi-text-box-outline' },
	{ id: 'route', label: 'Участники и этапы', icon: 'mdi-source-branch' },
	{ id: 'preview', label: 'Формы по ролям', icon: 'mdi-account-switch-outline' },
	{ id: 'check', label: 'Проверка', icon: 'mdi-clipboard-check-outline' },
]
const pending = ref<IChange | null>(null)
const afterApply = ref<Page | null>(null)
const dialog = computed({
	get: () => !!pending.value,
	set: (open: boolean) => { if (!open) cancelChange() },
})

function go(page: Page) {
	if (page === 'idea' || session.value.confirmed) session.value.page = page
}

function showChange(change: IChange, destination: Page | null = null) {
	afterApply.value = destination
	pending.value = change
}

function confirmIdea(goal: string, expenses: boolean) {
	const current = session.value.plan
	const next = copyPlan(current)
	next.goal = goal
	next.expenses = expenses
	if (session.value.confirmed && expenses !== current.expenses) {
		showChange({
			title: 'Изменить границы приложения',
			effects: [
				expenses ? 'После согласования появится этап проверки расходов.' : 'После согласования заявка будет завершаться.',
				expenses ? 'В маршруте появится задание для проверки суммы по отчёту.' : 'Этап проверки расходов и его форма будут исключены из маршрута.',
			],
			next,
		}, 'route')
		return
	}
	session.value.plan = next
	session.value.confirmed = true
	go('route')
}

function cancelChange() {
	pending.value = null
	afterApply.value = null
}

function applyChange() {
	if (!pending.value) return
	session.value.plan = pending.value.next
	if (session.value.trial) {
		const fresh = createTrial()
		fresh.values = { ...session.value.trial.values }
		session.value.trial = fresh
	}
	session.value.complete = false
	if (!session.value.plan.expenses && session.value.stage === 'expenses') session.value.stage = 'review'
	if (afterApply.value) go(afterApply.value)
	cancelChange()
}

function editStage(stage: Stage) {
	session.value.stage = stage
	go('route')
}

function finish() {
	if (session.value.trial?.at === 'done' && !checkPlan(session.value.plan).some(i => i.blocking)) {
		session.value.complete = true
	}
}
</script>

<template lang="pug">
q-page.trip-workspace
	main.trip-shell
		header.trip-top
			.trip-brand
				.trip-mark
					q-icon(name='mdi-briefcase-outline' size='28px')
				div
					h1 Командировки
					.small Конструктор мини-приложений
			.trip-status
				q-icon(
					:name='session.complete ? "mdi-check-circle-outline" : "mdi-pencil-outline"'
					size='16px'
				)
				span {{ session.complete ? 'Настройка завершена' : 'Черновик' }}
				q-btn(
					v-if='session.confirmed'
					flat
					round
					dense
					icon='mdi-restart'
					title='Начать заново'
					@click='resetOpen = true'
				)
		nav.trip-nav
			q-btn(
				v-for='page in pages'
				:key='page.id'
				flat
				no-caps
				align='left'
				:icon='page.icon'
				:label='page.label'
				:class='{ current: page.id === session.page }'
				:disable='!session.confirmed && page.id !== "idea"'
				@click='go(page.id)'
			)
		TripIdea(
			v-if='session.page === "idea"'
			:plan='session.plan'
			:confirmed='session.confirmed'
			@confirm='confirmIdea'
		)
		StageEditor(
			v-else-if='session.page === "route"'
			:plan='session.plan'
			:stage='session.stage'
			@select='session.stage = $event'
			@change='showChange'
			@preview='go("preview")'
			@check='go("check")'
		)
		FormPreview(
			v-else-if='session.page === "preview"'
			:plan='session.plan'
			:stage='session.stage'
			@select='session.stage = $event'
			@edit='go("route")'
			@check='go("check")'
		)
		TripCheck(
			v-else
			v-model:trial='session.trial'
			:plan='session.plan'
			:complete='session.complete'
			@edit='editStage'
			@change='showChange'
			@finish='finish'
		)
	q-dialog(v-model='dialog' backdrop-filter='blur(4px) saturate(150%)')
		q-card.change-dialog(v-if='pending')
			q-btn.close(round color='negative' icon='mdi-close' title='Закрыть' v-close-popup)
			q-card-section
				.text-caption Последствия изменения
				.text-h6 {{ pending.title }}
			q-card-section.q-pt-none
				ul.effects
					li(v-for='effect in pending.effects' :key='effect') {{ effect }}
					li(v-if='session.trial') Проверка начнётся с подачи заявки. Введённые значения сохранятся.
			q-card-actions(align='right')
				q-btn(flat no-caps color='primary' label='Отмена' v-close-popup)
				q-btn(unelevated no-caps color='primary' label='Применить' @click='applyChange')
	q-dialog(v-model='resetOpen' backdrop-filter='blur(4px) saturate(150%)')
		q-card.change-dialog
			q-btn.close(round color='negative' icon='mdi-close' title='Закрыть' v-close-popup)
			q-card-section
				.text-h6 Начать с первого вопроса?
				p.q-mt-sm Текущие настройки командировок и пробная заявка будут сброшены.
			q-card-actions(align='right')
				q-btn(flat no-caps color='primary' label='Отмена' v-close-popup)
				q-btn(
					unelevated
					no-caps
					color='primary'
					label='Начать заново'
					@click='session = newSession(); resetOpen = false'
				)
</template>

<style scoped lang="scss">
.trip-workspace {
	--trip-line: #d3dee6;
	--trip-tint: #eef2fa;
	--trip-muted: #506577;
	color: var(--dark2, #143c5f);
	background: #f3f6f9;
	padding: clamp(16px, 3.5vw, 48px) clamp(14px, 4vw, 60px);
}
.trip-shell {
	max-width: 1240px;
	margin-inline: auto;
}

.trip-top, .trip-brand, .trip-status {
	display: flex;
	align-items: center;
	gap: 12px;
}

.trip-top {
	justify-content: space-between;
}

.trip-mark {
	display: grid;
	place-items: center;
	width: 48px;
	height: 48px;
	border-radius: 8px;
	background: var(--dark2, #143c5f);
	color: white;
}

.trip-brand h1 {
	font-size: clamp(24px, 3vw, 34px);
	font-weight: 550;
	line-height: 1.2;
	margin: 0;
	letter-spacing: -.025em;
}

.trip-status {
	gap: 5px;
	font-size: 13px;
}

.trip-nav {
	display: flex;
	flex-wrap: wrap;
	gap: 4px;
	margin: 22px 0;
	padding-bottom: 7px;
	border-bottom: 1px solid var(--trip-line);
}

.trip-nav .current {
	background: #dce5f4;
}

.trip-workspace :deep(.trip-panel) {
	min-width: 0;
	padding: clamp(16px, 2.4vw, 30px);
	background-color: white;
	border: 1px solid var(--trip-line);
	border-radius: 8px;
}

.trip-workspace :deep(.trip-heading) {
	margin: 5px 0 18px;
	font-size: clamp(20px, 2.3vw, 26px);
	line-height: 1.28;
	letter-spacing: -.018em;
	font-weight: 550;
}

.trip-workspace :deep(.trip-caption), .trip-workspace :deep(.small) {
	font-size: 13px;
	line-height: 1.5;
	color: var(--trip-muted);
}

.trip-workspace :deep(.trip-caption) {
	display: flex;
	align-items: center;
	gap: 7px;
	font-weight: 500;
}

.trip-workspace :deep(.trip-actions) {
	display: flex;
	align-items: center;
	flex-wrap: wrap;
	gap: 8px;
	margin-top: 20px;
}

.trip-workspace :deep(.trip-subtitle) {
	margin-top: 18px;
	font-weight: 600;
}

.change-dialog {
	width: min(460px, 90vw);
	padding: 8px;
}

.effects {
	padding-inline-start: 20px;
	margin: 0;
}

.effects li + li {
	margin-top: 6px;
}

@media (max-width: 620px) {
	.trip-nav {
		display: grid;
		grid-template-columns: 1fr 1fr;
	}

	.trip-top {
		align-items: flex-start;
	}

}
</style>
