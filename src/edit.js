/**
 * WordPress dependencies
 */
import { __ } from "@wordpress/i18n";
import { useId, useState } from "@wordpress/element";
import {
	BlockControls,
	InspectorControls,
	useBlockProps,
	useInnerBlocksProps,
} from "@wordpress/block-editor";
import {
	Button,
	FlexBlock,
	Notice,
	PanelBody,
	Placeholder,
	RangeControl,
	TextControl,
	ToolbarGroup,
	ToolbarButton,
	__experimentalDivider as Divider,
	__experimentalHStack as HStack,
	__experimentalText as Text,
	__experimentalVStack as VStack,
} from "@wordpress/components";
import { useDispatch, useSelect } from "@wordpress/data";
import { plus } from "@wordpress/icons";

/**
 * Internal dependencies
 */
import "./editor.scss";
import getDisplayStyle from "./utils/getDisplayStyle";
import getSwatchSizeStyle from "./utils/swatchSize";
import ColorPaletteIcon from "./icon";
import {
	createSwatchBlock,
	SWATCH_BLOCK_NAME,
} from "./utils/createSwatchBlocks";
import generateColorName from "./utils/generateColorName";
import { normalizeColorToHex } from "./utils/colorValue";

const ALLOWED_BLOCKS = [SWATCH_BLOCK_NAME];
const DEFAULT_SWATCH_SIZE = 100;
const MIN_SWATCH_SIZE = 60;
const MAX_SWATCH_SIZE = 240;

/**
 * Generates a random hex color for the palette starter actions.
 *
 * @return {string} Random hex color.
 */
const generateRandomColor = () => {
	const letters = "0123456789ABCDEF";
	let color = "#";

	for (let i = 0; i < 6; i++) {
		color += letters[Math.floor(Math.random() * 16)];
	}

	return color;
};

/**
 * Creates a swatch block with a random color and generated name.
 *
 * @return {WPBlock} Swatch block instance.
 */
const createRandomSwatchBlock = () => {
	const color = generateRandomColor();

	return createSwatchBlock({
		color,
		name: generateColorName(color),
	});
};

/**
 * Split at top-level commas, keeping the arguments of rgb() and hsl() together.
 * Swatches store opaque hex, so don't silently discard an alpha channel.
 */
const parseColorList = (value) => {
	const colors = [];
	let start = 0;

	for (const match of (value + ",").matchAll(/\([^()]*\)|,/g)) {
		if (match[0] !== ",") {
			continue;
		}
		const color = value.slice(start, match.index).trim();
		start = match.index + 1;
		const hex = normalizeColorToHex(color);
		if (
			!hex ||
			!window.CSS.supports("color", color) ||
			color.includes("/") ||
			color.split(",").length > 3
		) {
			return [];
		}
		colors.push(hex);
	}

	return colors;
};

function ColorListInput({ onInsert }) {
	const [value, setValue] = useState("");
	const [invalid, setInvalid] = useState(false);
	const errorId = useId();

	const addColors = () => {
		if (!value.trim()) {
			return;
		}

		const colors = parseColorList(value);
		// Don't replace the placeholder (and the user's input) with a partial list.
		if (!colors.length) {
			setInvalid(true);
			return;
		}

		onInsert(colors.map((color) => createSwatchBlock({ color })));
	};

	return (
		<VStack spacing={2} expanded={false}>
			<HStack spacing={2} alignment="center" wrap>
				<FlexBlock>
					<TextControl
						label={__("Comma-separated colors", "color-palette-block")}
						hideLabelFromVision
						placeholder={__(
							"Enter colors: #f60, #0055aa, rgb(0, 128, 0)",
							"color-palette-block",
						)}
						value={value}
						aria-invalid={invalid}
						aria-describedby={invalid ? errorId : undefined}
						onChange={(text) => {
							setValue(text);
							setInvalid(false);
						}}
						onKeyDown={(event) => {
							if (event.key === "Enter" && !event.nativeEvent.isComposing) {
								event.preventDefault();
								event.stopPropagation();
								addColors();
							}
						}}
						__nextHasNoMarginBottom
						__next40pxDefaultSize
					/>
				</FlexBlock>
				<Button
					variant="secondary"
					onClick={addColors}
					disabled={!value.trim()}
					__next40pxDefaultSize
				>
					{__("Add Colors", "color-palette-block")}
				</Button>
			</HStack>
			{invalid && (
				<Notice status="error" isDismissible={false}>
					<span id={errorId}>
						{__(
							"Enter valid HEX, RGB or HSL colors without transparency or empty entries.",
							"color-palette-block",
						)}
					</span>
				</Notice>
			)}
		</VStack>
	);
}

/**
 * Editor component for the parent color palette block.
 *
 * @param {Object}   props               Block props.
 * @param {Object}   props.attributes    Current block attributes.
 * @param {string}   props.clientId      Current block client id.
 * @param {string}   props.className     Wrapper class name from Gutenberg.
 * @param {Function} props.setAttributes Attribute updater.
 * @return {JSX.Element} Editor markup.
 */
export default function Edit({
	attributes,
	clientId,
	className,
	setAttributes,
}) {
	const { swatchSize } = attributes;
	const displayStyle = getDisplayStyle(className);
	const blockProps = useBlockProps({ style: getSwatchSizeStyle(swatchSize) });

	const { innerBlockCount, themeColors } = useSelect(
		(select) => {
			const blockEditor = select("core/block-editor");
			const settings = blockEditor.getSettings();

			return {
				innerBlockCount: blockEditor.getBlockOrder(clientId).length,
				themeColors: settings.colors || [],
			};
		},
		[clientId],
	);

	const { insertBlocks } = useDispatch("core/block-editor");

	const insertSwatches = (blocks) => {
		if (!blocks.length) {
			return;
		}

		insertBlocks(blocks, innerBlockCount, clientId);
	};

	const addSingleSwatch = () => {
		insertSwatches([createRandomSwatchBlock()]);
	};

	const addThemeColors = () => {
		insertSwatches(
			themeColors.map((themeColor) =>
				createSwatchBlock({
					color: themeColor.color,
					name:
						themeColor.name ||
						themeColor.slug ||
						generateColorName(themeColor.color),
				}),
			),
		);
	};

	const addRandomPalette = () => {
		const randomCount = Math.floor(Math.random() * 4) + 4;
		const randomSwatches = Array.from(
			{ length: randomCount },
			createRandomSwatchBlock,
		);

		insertSwatches(randomSwatches);
	};

	const innerBlocksProps = useInnerBlocksProps(
		{ className: "color-palette__items" },
		{
			allowedBlocks: ALLOWED_BLOCKS,
			orientation: "horizontal",
			renderAppender: false,
		},
	);

	return (
		<>
			<InspectorControls>
				<PanelBody title={__("Swatch Size", "color-palette-block")}>
					<RangeControl
						label={__("Size", "color-palette-block")}
						value={swatchSize || DEFAULT_SWATCH_SIZE}
						onChange={(nextSize) =>
							setAttributes({
								swatchSize: Number.isFinite(nextSize) ? nextSize : undefined,
							})
						}
						onReset={() => setAttributes({ swatchSize: undefined })}
						min={MIN_SWATCH_SIZE}
						max={MAX_SWATCH_SIZE}
						step={4}
						allowReset
						resetFallbackValue={DEFAULT_SWATCH_SIZE}
					/>
				</PanelBody>
			</InspectorControls>
			<BlockControls>
				<ToolbarGroup>
					<ToolbarButton
						icon={plus}
						label={__("Add swatch", "color-palette-block")}
						onClick={addSingleSwatch}
					/>
				</ToolbarGroup>
			</BlockControls>

			<div {...blockProps}>
				<div className={`color-palette color-palette--${displayStyle}`}>
					{innerBlockCount > 0 ? (
						<>
							<div {...innerBlocksProps} />
							<div className="color-palette__editor-actions">
								<Button variant="secondary" onClick={addSingleSwatch}>
									{__("Add Swatch", "color-palette-block")}
								</Button>
							</div>
						</>
					) : (
						<Placeholder
							icon={<ColorPaletteIcon />}
							label={__("Color Palette", "color-palette-block")}
							instructions={__(
								"Start with theme colors, generate a palette, or add your own.",
								"color-palette-block",
							)}
						>
							<VStack
								spacing={4}
								style={{ flexBasis: "100%", width: "100%", maxWidth: "645px" }}
							>
								<HStack spacing={2} justify="flex-start" wrap>
									{themeColors.length > 0 && (
										<Button variant="primary" onClick={addThemeColors}>
											{__("Theme Colors", "color-palette-block")}
										</Button>
									)}
									<Button
										variant={themeColors.length > 0 ? "secondary" : "primary"}
										onClick={addRandomPalette}
									>
										{__("Surprise Me", "color-palette-block")}
									</Button>
									<Button variant="secondary" onClick={addSingleSwatch}>
										{__("Add Swatch", "color-palette-block")}
									</Button>
								</HStack>
								<HStack spacing={3} alignment="center" aria-hidden="true">
									<FlexBlock>
										<Divider style={{ color: "#ddd" }} />
									</FlexBlock>
									<Text variant="muted" upperCase size={11}>
										{__("or", "color-palette-block")}
									</Text>
									<FlexBlock>
										<Divider style={{ color: "#ddd" }} />
									</FlexBlock>
								</HStack>
								<ColorListInput onInsert={insertSwatches} />
							</VStack>
							{/* Keep the inner blocks mount available so placeholder actions can insert the first swatch. */}
							<div {...innerBlocksProps} style={{ display: "none" }} />
						</Placeholder>
					)}
				</div>
			</div>
		</>
	);
}
