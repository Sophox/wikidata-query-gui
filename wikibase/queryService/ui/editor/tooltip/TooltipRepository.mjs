export const TooltipRepository = function ( api, initialLanguage, $ ) {
	'use strict';

	let lang = initialLanguage;

	function createLabelDescriptionTooltip( label, description, id ) {
		if ( !label.value && !description.value ) {
			return null;
		}
		const $title = $( '<span>' ).attr( 'lang', label.language ).text( label.value );
		const $idNode = $( '<span>' ).text( '(' + id + ')' );
		const $heading = $( '<span>' ).append( $title, ' ', $idNode );
		const $description = $( '<small>' ).attr( 'lang', description.language ).text( description.value );
		return $( '<div>' ).append( $heading, '<br>', $description );
	}

	// TODO: would be nice to add the datatype here
	function getTooltipForLabelDescriptionEntity( entityId ) {
		return api.getEntitiesData( [ entityId ], lang ).then( function ( entitiesData ) {
			const entityData = entitiesData.get( entityId );
			if ( entityData.missing !== undefined ) {
				return null;
			}
			const label = entityData.labels[lang] || {};
			const description = entityData.descriptions[lang] || {};

			return createLabelDescriptionTooltip( label, description, entityId );
		} );
	}

	function createLexemeTooltip( lemmas, languageLabel, lexCatLabel, lexemeId ) {
		const $lemmasAsSpans = Object.keys( lemmas ).map( function ( lemmaLang ) {
			const lemmaValue = lemmas[lemmaLang].value;
			return $( '<span>' ).attr( 'lang', lemmaLang ).text( lemmaValue );
		} );
		const $title = $lemmasAsSpans.reduce( function ( $acc, $lemma, index ) {
			if ( index > 0 ) {
				$acc.append( '/' );
			}
			return $acc.append( $lemma );
		}, $( '<span>' ) );
		const $idNode = $( '<span>' ).text( '(' + lexemeId + ')' );
		const $heading = $( '<span>' ).append( $title, ' ', $idNode );

		const $language = $( '<span>' ).attr( 'lang', languageLabel.language ).text( languageLabel.value );
		const $lexicalCategory = $( '<span>' ).attr( 'lang', lexCatLabel.language ).text( lexCatLabel.value );
		const $description = $( '<small>' ).append( $language, ', ', $lexicalCategory );

		return $( '<div>' ).append( $heading, '<br>', $description );
	}

	function getTooltipForLexeme( lexemeId ) {
		return api.getEntitiesData( [ lexemeId ], lang ).then( function ( entitiesData ) {
			const lexemeData = entitiesData.get( lexemeId );
			if ( lexemeData.missing !== undefined ) {
				return null;
			}
			const languageId = lexemeData.language;
			const lexicalCategoryId = lexemeData.lexicalCategory;

			return api.getEntitiesData( [ languageId, lexicalCategoryId ], lang ).then( function ( entitiesData ) {
				const languageData = entitiesData.get( languageId );
				const lexicalCategoryData = entitiesData.get( lexicalCategoryId );
				const languageLabel = languageData.labels && languageData.labels[lang] || { value: languageId, language: lang };
				const lexicalCategoryLabel = lexicalCategoryData.labels && lexicalCategoryData.labels[lang] || { value: lexicalCategoryId, language: lang };

				return createLexemeTooltip( lexemeData.lemmas, languageLabel, lexicalCategoryLabel, lexemeId );
			} );
		} );
	}

	return {
		getTooltipContentForId: function ( id ) {
			if ( id.match( /^[Q|P]\d+$/ ) ) {
				return getTooltipForLabelDescriptionEntity( id );
			}

			if ( id.match( /^L\d+$/ ) ) {
				return getTooltipForLexeme( id );
			}

			throw new Error( 'Unknown entity type for id: ' + id );
		},
		setLanguage: function ( newLanguage ) { lang = newLanguage; }
	};
};
