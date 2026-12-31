import "bootstrap/dist/css/bootstrap.min.css";
import { useEffect, useState } from 'react';
import Modal from "react-bootstrap/Modal";
import ModalHeader from "react-bootstrap/ModalHeader";
import ModalTitle from "react-bootstrap/ModalTitle";
import ModalBody from "react-bootstrap/ModalBody";
import ModalFooter from "react-bootstrap/ModalFooter";
import { useFormik } from "formik";
import * as Yup from 'yup';
import FetchData from '../Hooks/FetchData'
import Alert from 'react-bootstrap/Alert';
import SchoolLogo, { saveLogo } from './SchoolLogo';

function SchoolsIU(props) {
    const [isVisible, setVisible] = useState(false)
    const [message, setMessage] = useState('')
    const [alertType, setAlertType] = useState('')
    const [logo, setLogo] = useState(null) // for a new school, saved right after the school itself
    const [logoReset, setLogoReset] = useState(0)

    const validationSchema = Yup.object().shape({
        SchoolName: Yup.string().required('School name is required'),
        EmailID: Yup.string().email().required('Email is required'),
        Address: Yup.string().required('Address is required'),
    });

    const formik = useFormik({
        enableReinitialize: true,  // This ensures the form will reinitialize when the userData changes
        validationSchema,
        validateOnChange: false,
        validateOnBlur: false,
        initialValues: {
            SchoolID: props?.editRow?.SchoolID || -1,
            SchoolName: props?.editRow?.SchoolName || "",
            Address: props?.editRow?.Address || "",
            EmailID: props?.editRow?.EmailID || "",
        },
        onSubmit: (data) => {
            let httpMethod = props.editRow?.SchoolID > 0 ? 'put' : 'post'
            let endpoint = 'school'
            let body = {
                "school": {
                    "SchoolID": props.editRow?.SchoolID > 0 ? data.SchoolID : null,
                    "SchoolName": data.SchoolName,
                    "Address": data.Address,
                    "EmailID":data.EmailID,
                }
            }


            FetchData(endpoint, httpMethod, body, async (result) => {
                if (!result.data.error) {
                    if (httpMethod === 'post' && logo) {
                        try {
                            await saveLogo(result.data.data.insertId, logo)
                        } catch (err) {
                            hideModal('warning', `School added, but its logo was not saved: ${err.message} You can add the logo with Edit.`)
                            return
                        }
                    }
                    hideModal(result?.data?.error === true ? 'danger' : 'success', result?.data?.message)
                }
                else {
                    setAlertType('danger')
                    setMessage(result.data.message)
                }
            })
        },

    });

    const showModal = () => {
        setVisible(true)
        props.handleModalOpen(true);
    };

    const hideModal = (alertType, msg) => {
        formik.resetForm()
        setLogo(null)
        setMessage('')
        setVisible(false)
        props.handleModalClosed(msg, alertType, true);
    };

    useEffect(() => {
        if (props?.editRow?.SchoolID > -1) {
            showModal()
        } 
    }, [props?.editRow?.SchoolID])

    return (
        <>
            <button type="button" className="btn btn-primary float-end" onClick={showModal}>
                Add New School
            </button>
            <Modal show={isVisible} size="lg" dialogClassName={"primaryModal"}>
                <form onSubmit={formik.handleSubmit}>
                    <ModalHeader>
                        <ModalTitle>{props.editRow?.SchoolID > -1 ? 'Update Existing' : 'Add New'} School</ModalTitle>
                    </ModalHeader>
                    <ModalBody>
                        {message.length <= 0 ? null : <Alert key={alertType} variant={alertType}>
                            {message}
                        </Alert>}
                        <div className="">
                            <div className="form-group">
                                <label htmlFor="SchoolName">School Name</label>
                                <input
                                    name="SchoolName"
                                    type="text"
                                    className="form-control"
                                    onChange={formik.handleChange}
                                    value={formik.values.SchoolName}
                                />
                                {formik.submitCount > 0 && formik.errors.SchoolName && (
                                    <div className="text-danger">
                                        {formik.errors.SchoolName}
                                    </div>
                                )}
                            </div>

                            <div className="form-group">
                                <label htmlFor="EmailID">Email ID</label>
                                <input
                                    name="EmailID"
                                    type="email"
                                    className="form-control"
                                    onChange={formik.handleChange}
                                    value={formik.values.EmailID}
                                />
                                {formik.submitCount > 0 && formik.errors.EmailID && (
                                    <div className="text-danger">
                                        {formik.errors.EmailID}
                                    </div>
                                )}
                            </div>

                            <div className="form-group">
                                <label htmlFor="Address">Address</label>
                                <input
                                    name="Address"
                                    type="text"
                                    className="form-control"
                                    onChange={formik.handleChange}
                                    value={formik.values.Address}
                                />
                                {formik.submitCount > 0 && formik.errors.Address && (
                                    <div className="text-danger">
                                        {formik.errors.Address}
                                    </div>
                                )}
                            </div>

                            <div className="form-group mt-2">
                                <label>School Logo{props?.editRow?.SchoolID > 0 ? '' : ' (optional)'}</label>
                                {props?.editRow?.SchoolID > 0
                                    ? <SchoolLogo schoolID={props.editRow.SchoolID} />
                                    : <SchoolLogo key={logoReset} onChange={setLogo} />}
                            </div>
                        </div>
                    </ModalBody>
                    <ModalFooter>
                        <button type="reset" className="btn btn-warning" onClick={(e) => { formik.handleReset(e); setLogo(null); setLogoReset((n) => n + 1); }}>Reset</button>
                        <button type="button" className="btn btn-secondary" onClick={() => hideModal('info', 'Action cancelled by user!')}>Cancel</button>
                        <button type="submit" className="btn btn-primary">Save</button>
                    </ModalFooter>
                </form>
            </Modal>
        </>
    )
}

export default SchoolsIU;