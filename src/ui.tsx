import { useEffect, useRef, type ReactNode } from "react";

/** Cửa sổ dùng thẻ dialog của trình duyệt: tự giữ con trỏ bàn phím bên trong và đóng bằng Esc. */
export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
    const ref = useRef<HTMLDialogElement>(null);
    useEffect(() => {
        const el = ref.current!;
        if (!el.open) el.showModal();
        return () => el.close();
    }, []);
    return (
        <dialog ref={ref} aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }}>
            <header>
                <h2>{title}</h2>
                <button type="button" className="close" aria-label="Đóng cửa sổ" onClick={onClose}>
                    ×
                </button>
            </header>
            <div className="body">{children}</div>
        </dialog>
    );
}

/** Một hàng lựa chọn bấm một lần. */
export function Choice<T extends string | number>({ label, name, value, options, onChange }: { label: string; name: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
    return (
        <fieldset>
            <legend>{label}</legend>
            <div className="choice">
                {options.map(([v, text]) => (
                    <label key={v}>
                        <input type="radio" name={name} checked={v === value} onChange={() => onChange(v)} />
                        <span>{text}</span>
                    </label>
                ))}
            </div>
        </fieldset>
    );
}
