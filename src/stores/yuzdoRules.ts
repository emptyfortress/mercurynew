import { defineStore } from 'pinia'
import { uid } from 'quasar'
import { reactive } from 'vue'

export const ruleOperations = [
	{ id: 'send', label: 'Отправка' },
	{ id: 'receive', label: 'Получение' },
	{ id: 'archive', label: 'Загрузка исходящих в архив' },
] as const

export type RuleOperation = (typeof ruleOperations)[number]['id']

export interface ProcessingRule {
	id: string
	operation: RuleOperation | null
	documentType: string
	format: string
	cardId: string | null
	readerId: string | null
	updaterId: string | null
	creatorId: string | null
	transformationId: string | null
}

export interface XsltTransformation {
	id: string
	name: string
	text: string
}

interface ProcessingSettings {
	rules: ProcessingRule[]
	transformations: XsltTransformation[]
}

export const ruleCards = [
	{ id: 'document', kind: 'type', label: 'Тип · Документ' },
	{ id: 'outgoing-upd', kind: 'kind', label: 'Вид · Исходящий УПД (970)' },
	{ id: 'incoming-upd', kind: 'kind', label: 'Вид · Входящий УПД (970)' },
	{ id: 'outgoing-letter', kind: 'kind', label: 'Вид · Исходящее письмо' },
	{ id: 'incoming-letter', kind: 'kind', label: 'Вид · Входящее письмо' },
]

export const operatorDocuments = [
	{ name: 'Invoice', formats: ['utd970_05_02_01', 'utd970_05_03_01'], requiresFormat: true },
	{ name: 'UniversalTransferDocument', formats: ['utd970_05_02_01'], requiresFormat: true },
	{ name: 'Nonformalized', formats: [], requiresFormat: false },
]

function component(id: string, label: string, custom = false) {
	const assembly = custom ? 'Contoso.EDI.Components' : 'DocsVision.Edi.Runtime.Diadoc'
	const version = custom ? '1.0.0' : '6.1.0'
	return { id, label, details: `${assembly}.${label} · ${assembly} · ${version}` }
}

export const ruleReaders = [
	component('upd-reader', 'SellerInvoice970DataReader'),
	component('document-reader', 'DocumentDataReader'),
	component('custom-reader', 'CustomDocumentDataReader', true),
]

export const ruleUpdaters = [
	component('upd-updater', 'SellerInvoice970Updater'),
	component('document-updater', 'DocumentUpdater'),
	component('custom-updater', 'CustomDocumentUpdater', true),
]

export const ruleCreators = [
	component('incoming-upd-creator', 'BuyerInvoice970Creator'),
	component('outgoing-upd-creator', 'SellerInvoice970Creator'),
	component('document-creator', 'DocumentCreator'),
	component('custom-creator', 'CustomDocumentCreator', true),
]

export const exampleStylesheet = `<?xml version="1.0" encoding="UTF-8"?>
<xsl:stylesheet version="1.0" xmlns:xsl="http://www.w3.org/1999/XSL/Transform">
  <xsl:template match="/">
    <Attributes/>
  </xsl:template>
</xsl:stylesheet>`

export function newRule(operation: RuleOperation | null = null, id = uid()): ProcessingRule {
	return {
		id,
		operation,
		documentType: '',
		format: '',
		cardId: null,
		readerId: null,
		updaterId: null,
		creatorId: null,
		transformationId: null,
	}
}

export function ruleOperationLabel(operation: RuleOperation | null) {
	return ruleOperations.find(({ id }) => id === operation)?.label
}

export function ruleLabel(rule: ProcessingRule) {
	const card = ruleCards.find(({ id }) => id === rule.cardId)?.label.split(' · ')[1]
	const document = [rule.documentType, rule.format].filter(Boolean).join(' · ')
	return [ruleOperationLabel(rule.operation), document, card].filter(Boolean).join(' · ')
}

function demoSettings(): ProcessingSettings {
	return {
		rules: [
			{
				...newRule('send'),
				cardId: 'outgoing-upd',
				readerId: 'upd-reader',
				updaterId: 'upd-updater',
			},
			{
				...newRule('receive'),
				documentType: 'Invoice',
				format: 'utd970_05_02_01',
				cardId: 'incoming-upd',
				creatorId: 'incoming-upd-creator',
				transformationId: 'upd-attributes',
			},
			{
				...newRule('archive'),
				documentType: 'Invoice',
				format: 'utd970_05_02_01',
				cardId: 'outgoing-upd',
				creatorId: 'outgoing-upd-creator',
			},
		],
		transformations: [
			{ id: 'upd-attributes', name: 'Дополнительные атрибуты УПД', text: exampleStylesheet },
		],
	}
}

export const useYuzdoRules = defineStore('yuzdoRules', () => {
	const settingsByConnection = reactive<Record<string, ProcessingSettings>>({})

	function getSettings(connectionId: string) {
		settingsByConnection[connectionId] ??= demoSettings()
		return settingsByConnection[connectionId]
	}

	function removeSettings(connectionId: string) {
		delete settingsByConnection[connectionId]
	}

	return { settingsByConnection, getSettings, removeSettings }
})
