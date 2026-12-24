<script setup lang="ts">
import type { Component } from 'vue'
import LucideHandshake from '@/components/icons/LucideHandshake.vue'
import MdiEmailSealOutline from '@/components/icons/MdiEmailSealOutline.vue'

type Card = {
	label: string
	icon: string | Component
	to?: string
	description?: string[]
	featured?: boolean
	status?: string
}

const sections: { title: string; icon: string; description: string; items: Card[] }[] = [
	{
		title: 'Карточки',
		icon: 'mdi-card-text-outline',
		description: 'Виды документов, их поля, роли, состояния и связи',
		items: [
			{
				label: 'Конструктор карточек',
				icon: 'mdi-card-text-outline',
				to: '/dvmain/cards',
				description: ['Виды и поля', 'Роли и права', 'Состояния и переходы', 'Разметки'],
				featured: true,
			},
			{
				label: 'Операторы ЮЗДО',
				icon: MdiEmailSealOutline,
				to: '/dvmain/yuzdo-operators',
			},
			{ label: 'Справочник ссылок', icon: 'mdi-link-variant' },
		],
	},
	{
		title: 'Папки и поиск',
		icon: 'mdi-folder-multiple-outline',
		description: 'Как сотрудник находит документы в Web-клиенте',
		items: [
			{ label: 'Каталог папок', icon: 'mdi-folder-outline', to: '/dvmain/folders' },
			{ label: 'Конструктор поисковых запросов', icon: 'mdi-magnify', to: '/dvmain/search' },
			{ label: 'Конструктор представлений', icon: 'mdi-view-column-outline', to: '/dvmain/views' },
			{
				label: 'Справочник типов папок',
				icon: 'mdi-folder-cog-outline',
				to: '/dvmain/folder-types',
			},
		],
	},
	{
		title: 'Web-разметки',
		icon: 'mdi-view-dashboard-outline',
		description: 'Как выглядят страницы и формы Web-клиента',
		items: [
			{ label: 'Рабочая область', icon: 'mdi-view-grid-outline', to: '/dvmain/webframe' },
			{ label: 'Разметки справочников', icon: 'mdi-format-list-bulleted-square' },
			{ label: 'Управление локациями', icon: 'mdi-map-marker-outline' },
			{ label: 'Локализации разметок', icon: 'mdi-translate' },
			{ label: 'Проекты переноса разметок', icon: 'mdi-archive-outline', to: '/dvmain/projects' },
		],
	},
	{
		title: 'Согласования и процессы',
		icon: 'mdi-sitemap-outline',
		description: 'Как движутся документы',
		items: [
			{ label: 'Конструктор согласований', icon: LucideHandshake, to: '/dvmain/approve' },
			{ label: 'Мониторинг согласований', icon: 'mdi-monitor-dashboard', status: 'Позднее' },
			{
				label: 'Настройка шаблонов процессов',
				icon: 'mdi-sitemap-outline',
				to: '/dvmain/process/constructor',
			},
			{
				label: 'Мониторинг процессов',
				icon: 'mdi-monitor-dashboard',
				to: '/dvmain/process/monitor',
			},
		],
	},
]
</script>

<template lang="pug">
q-page.variant-page(padding)
	.variant-content
		.variant-heading.row.items-center.justify-between
			h1.text-h5.text-weight-medium.q-ma-none Конструкторы и справочники
			button.variant-settings(type='button')
				q-icon(name='mdi-cog-outline' size='24px')
				span Системные настройки
				q-icon(name='mdi-chevron-right' size='24px')
		section.variant-section(v-for='section in sections' :key='section.title')
			.variant-section__heading
				h2.variant-section__title.text-h6.text-weight-medium.q-ma-none
					q-icon(:name='section.icon' color='primary' size='24px')
					span {{ section.title }}
				p.variant-section__description.q-mt-sm.q-mb-none {{ section.description }}
			.variant-section__items
				component.variant-card(
					v-for='item in section.items'
					:key='item.label'
					:is='item.to ? "router-link" : "div"'
					:to='item.to'
					:class='{ "variant-card_featured": item.featured, "variant-card_inactive": !item.to }'
				)
					q-icon.variant-card__icon(:name='typeof item.icon === "string" ? item.icon : undefined' size='28px')
						component(v-if='typeof item.icon !== "string"' :is='item.icon')
					.variant-card__body
						.variant-card__label {{ item.label }}
						.variant-card__description(v-if='item.description')
							span(v-for='part in item.description' :key='part') {{ part }}
					span.variant-card__status(v-if='item.status') {{ item.status }}
					q-icon.variant-card__arrow(v-if='item.to' name='mdi-chevron-right' size='22px')

		.row.justify-center.q-mt-md
			q-btn(flat dense no-caps label='Показать фон' to='/dvmain')
</template>

<style scoped lang="scss">
.variant-content {
	max-width: 1500px;
	margin: 0 auto;
}
.variant-heading {
	gap: 1rem;
	padding: 1rem 0;
}
.variant-settings {
	display: inline-flex;
	align-items: center;
	gap: 8px;
	padding: 8px 16px;
	border: 1px solid transparent;
	border-radius: var(--rad);
	background: transparent;
	color: inherit;
	font: inherit;
	cursor: pointer;
}
.variant-section {
	display: grid;
	grid-template-columns: 260px minmax(0, 1fr);
	gap: 24px;
	padding: 20px 0;
	border-top: 1px solid var(--my-border-color);
}
.variant-section__heading {
	padding: 8px 20px 8px 0;
}
.variant-section__title {
	display: flex;
	align-items: flex-start;
	gap: 12px;
	line-height: 1.2;
}
.variant-section__title .q-icon {
	flex: none;
}
.variant-section__description,
.variant-card__description {
	color: color-mix(in srgb, var(--dark2) 25%, var(--q-secondary));
}
.variant-section__description {
	margin-left: 36px;
}
.variant-card__description {
	display: flex;
	flex-wrap: wrap;
	gap: 0.5rem;
}
.variant-card__description span + span {
	border-left: 1px solid var(--my-border-color);
	padding-left: 0.5rem;
}
.variant-section__items {
	display: grid;
	grid-template-columns: repeat(5, minmax(0, 1fr));
	gap: 12px;
}
.variant-card {
	position: relative;
	display: flex;
	flex-direction: column;
	gap: 12px;
	min-height: 120px;
	padding: 16px;
	border: 1px solid transparent;
	border-radius: var(--rad);
	background: #fff;
	color: inherit;
	text-decoration: none;
}
.variant-card[href]:hover {
	border-color: var(--q-primary);
	box-shadow: var(--shad);
}
.variant-settings:hover {
	border-color: transparent;
	background: #fff;
	box-shadow: 0 1px 3px rgb(0 0 0 / 14%);
}
.variant-card__icon {
	align-self: flex-start;
	padding: 0;
	border-radius: var(--rad);
	color: var(--icon);
}
.variant-card__label {
	color: var(--q-primary);
}
.variant-card__arrow {
	position: absolute;
	top: 19px;
	right: 12px;
	color: var(--icon);
}
.variant-card__status {
	position: absolute;
	top: 16px;
	right: 12px;
	font-size: 0.75rem;
	color: var(--dark2);
}
.variant-card_featured {
	grid-column: span 3;
	display: grid;
	grid-template-columns: auto minmax(0, 1fr);
	align-content: center;
	align-items: center;
}
.variant-card_featured .variant-card__icon {
	align-self: center;
}
.variant-card_featured .variant-card__body {
	display: contents;
}
.variant-card_featured .variant-card__description {
	grid-column: 2;
}
.variant-card_featured .variant-card__label {
	font-size: 1.25rem;
	font-weight: 500;
}
@media (max-width: 1000px) {
	.variant-section__items {
		grid-template-columns: repeat(2, minmax(0, 1fr));
	}
	.variant-card_featured {
		grid-column: span 2;
	}
}
@media (max-width: 600px) {
	.variant-section {
		grid-template-columns: 1fr;
		gap: 12px;
	}
	.variant-section__items {
		grid-template-columns: 1fr;
	}
	.variant-card_featured {
		grid-column: auto;
	}
}
</style>
