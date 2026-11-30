import styles from "./Textarea.module.css";

interface TextareaProps {
	label: string;
	value: string;
	onChange: (value: string) => void;
	required?: boolean;
	rows?: number;
	maxLength?: number;
}

function Textarea({ label, value, onChange, required = false, rows = 4, maxLength }: TextareaProps) {
	const handleTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
		onChange(e.target.value);
	};

	return (
		<label className={styles.label}>
			<textarea
				required={required}
				className={styles.textarea}
				value={value}
				onChange={handleTextareaChange}
				spellCheck={true}
				autoComplete="off"
				rows={rows}
				maxLength={maxLength}
			/>
			<span className={styles.name}>{label}:</span>
			{maxLength !== undefined && (
				<span className={styles.counter}>{value.length} / {maxLength}</span>
			)}
		</label>
	);
}

export default Textarea;
