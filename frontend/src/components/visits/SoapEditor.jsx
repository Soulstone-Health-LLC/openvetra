import ReactQuill from "react-quill-new";
import "react-quill-new/dist/quill.snow.css";
import "./SoapEditor.css";

const MODULES = {
  toolbar: [
    ["bold", "italic", "underline"],
    [{ list: "ordered" }, { list: "bullet" }],
    ["clean"],
  ],
};

const FORMATS = ["bold", "italic", "underline", "list"];

const READ_ONLY_MODULES = { toolbar: false };

const SoapEditor = ({ value, onChange, readOnly = false }) => (
  <ReactQuill
    theme="snow"
    value={value}
    onChange={onChange}
    modules={readOnly ? READ_ONLY_MODULES : MODULES}
    formats={FORMATS}
    readOnly={readOnly}
    className={readOnly ? "soap-editor soap-editor--readonly" : "soap-editor"}
  />
);

export default SoapEditor;
