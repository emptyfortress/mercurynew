<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { uid } from 'quasar'

type TestCase = {
	id: string
	name: string
	success: string
	failure?: string
	description?: string
	pending?: boolean
}

const emit = defineEmits<{ runCompleted: [] }>()
const testCases = ref<TestCase[]>([
	{
		id: 'create-request',
		name: 'Создание заявки на командировку',
		success: 'Заявка сохранилась и появилась в реестре со статусом «Черновик».',
		failure: 'После сохранения заявка не появилась в реестре.',
	},
	{
		id: 'required-fields',
		name: 'Проверка обязательных полей',
		success: 'Приложение остановило отправку заявки без даты окончания поездки.',
		failure: 'Заявка без даты окончания поездки ушла на согласование.',
	},
	{
		id: 'manager-approval',
		name: 'Согласование руководителем',
		success: 'После согласования руководителем заявка поступила бухгалтеру.',
		failure: 'После согласования руководителем бухгалтер не получил заявку.',
	},
	{
		id: 'return-for-rework',
		name: 'Возврат заявки на доработку',
		success: 'Заявка вернулась сотруднику с комментарием руководителя.',
		failure: 'Заявка вернулась сотруднику, но комментарий руководителя не отобразился.',
	},
	{
		id: 'accounting-access',
		name: 'Права доступа бухгалтера',
		success: 'Бухгалтер может проверить расходы и не может менять данные поездки.',
		failure: 'У бухгалтера есть право менять даты поездки.',
	},
])
const testStatuses = {
	passed: {
		label: 'Пройден', icon: 'mdi-check-circle-outline', color: 'positive', rowColor: 'bg-green-1',
	},
	failed: {
		label: 'Ошибка', icon: 'mdi-close-circle-outline', color: 'negative', rowColor: 'bg-pink-1',
	},
	pending: {
		label: 'Не запускался', icon: 'mdi-clock-outline', color: 'grey-8', rowColor: 'bg-white',
	},
}
const failedTest = ref('required-fields')
const results = computed(() => testCases.value.map((test) => {
	const failed = test.id === failedTest.value
	return {
		test,
		status: test.pending ? testStatuses.pending : failed ? testStatuses.failed : testStatuses.passed,
		message: test.pending ? '' : failed ? test.failure : test.success,
	}
}))
const running = ref(false)
const addTestOpen = ref(false)
const testName = ref('')
const testDescription = ref('')
const canAddTest = computed(() => !!testName.value.trim() && !!testDescription.value.trim())
const detailsOpen = ref(false)
const selectedResult = ref<(typeof results.value)[number]>()
let runTimer: ReturnType<typeof setTimeout> | undefined

function runTests() {
	if (running.value) return

	const pendingTests = testCases.value.filter(({ pending }) => pending)
	running.value = true
	runTimer = setTimeout(() => {
		for (const test of pendingTests) test.pending = false
		failedTest.value = failedTest.value === 'required-fields' ? 'return-for-rework' : 'required-fields'
		running.value = false
		runTimer = undefined
		emit('runCompleted')
	}, 3000)
}

function showTestDetails(result: (typeof results.value)[number]) {
	selectedResult.value = result
	detailsOpen.value = true
}

function openAddTest() {
	testName.value = ''
	testDescription.value = ''
	addTestOpen.value = true
}

function addTest() {
	if (!addTestOpen.value || !canAddTest.value) return

	testCases.value.push({
		id: uid(),
		name: testName.value.trim(),
		description: testDescription.value.trim(),
		pending: true,
		success: 'Демонстрационная проверка завершилась успешно.',
	})
	addTestOpen.value = false
}

onBeforeUnmount(() => clearTimeout(runTimer))
</script>

<template lang="pug">
.assistant-tests
	.row.items-center.q-gutter-sm
		q-btn(unelevated no-caps color='primary' label='Run tests' :loading='running' @click='runTests')
		q-btn(
			outline no-caps color='primary' label='Добавить тест'
			aria-haspopup='dialog' @click='openAddTest'
		)
	q-list.assistant-tests__results.bg-white.q-mt-md(
		bordered separator
		:aria-busy='running'
		aria-live='polite'
	)
		q-item(
			v-for='(result, index) in results'
			:key='result.test.id'
			:class='result.status.rowColor'
			clickable
			aria-haspopup='dialog'
			@click='showTestDetails(result)'
		)
			q-item-section(side)
				q-item-label(caption) {{ index + 1 }}.
			q-item-section {{ result.test.name }}
			q-item-section(side)
				.row.items-center.no-wrap
					q-item-label(caption) {{ result.status.label }}
					q-icon.q-ml-xs(:name='result.status.icon' :color='result.status.color')
	q-dialog(
		v-model='detailsOpen'
		backdrop-filter='blur(4px) saturate(150%)'
		aria-labelledby='assistant-test-details-title'
	)
		q-card.assistant-tests__dialog(v-if='selectedResult')
			q-btn.close(round color='negative' icon='mdi-close' title='Закрыть' v-close-popup)
			q-card-section
				h3#assistant-test-details-title.text-h6.q-my-none {{ selectedResult.test.name }}
				.text-weight-medium(:class="'text-' + selectedResult.status.color")
					| {{ selectedResult.status.label }}
			q-card-section.q-pt-none
				p.q-my-none(v-if='selectedResult.test.description') {{ selectedResult.test.description }}
				p.q-mt-xs.q-mb-none(v-if='selectedResult.message') {{ selectedResult.message }}
	q-dialog(
		v-model='addTestOpen'
		backdrop-filter='blur(4px) saturate(150%)'
		aria-labelledby='assistant-add-test-title'
	)
		q-card.assistant-tests__dialog
			q-btn.close(round color='negative' icon='mdi-close' title='Закрыть' v-close-popup)
			q-form(@submit.prevent='addTest')
				q-card-section
					h3#assistant-add-test-title.text-h6.q-my-none Добавить тест
				q-card-section.q-pt-none
					q-input(v-model='testName' label='Название теста' outlined dense autofocus)
					p#assistant-test-description.q-mt-md.q-mb-xs Опишите, что именно нужно протестировать.
					q-input(
						v-model='testDescription'
						type='textarea' rows='4' outlined
						aria-labelledby='assistant-test-description'
					)
				q-card-actions(align='right')
					q-btn(flat no-caps color='primary' label='Отмена' v-close-popup)
					q-btn(
						unelevated no-caps color='primary' label='Добавить' type='submit'
						:disable='!canAddTest'
					)
</template>

<style scoped lang="scss">
.assistant-tests {
	max-width: 46rem;
}

.assistant-tests__results {
	border-color: var(--my-border-color);
	border-radius: var(--rad);
	overflow: hidden;
}

.assistant-tests__dialog {
	width: 460px;
	max-width: calc(100vw - 48px);
}
</style>
